import random
import re
import time
from datetime import datetime
from .base_collector import BaseCollector

try:
    import requests
except ImportError:
    requests = None


class RateLimited(Exception):
    """Wikipedia asked us to stop for now."""


def _clean(text):
    """Remove comments, references and small print markup from wiki text."""
    text = re.sub(r'<!--.*?-->', '', text, flags=re.S)
    text = re.sub(r'<ref[^>]*/>', '', text)
    text = re.sub(r'<ref.*?</ref>', '', text, flags=re.S)
    return re.sub(r'</?(?:small|br|nowiki)[^>]*>', ' ', text)


def _fields(content):
    """The labeled lines of a page's ship box, such as {'tonnage': '{{GT|183521}}'}."""
    found = {}
    for name, value in re.findall(r'^\s*\|\s*(?:Ship )?([A-Za-z ]+?)\s*=(.*?)(?=^\s*\||^\s*\}\}|\Z)',
                                  _clean(content), flags=re.S | re.M):
        value = value.strip(' \n*')
        if value:
            found.setdefault(name.lower(), value)
    return found


def _whole(value):
    match = re.search(r'\d[\d,]*', value or '')
    return int(match[0].replace(',', '')) if match else None


def _meters(value):
    """Reads '{{convert|323|m|ftin}}', '{{cvt|137|ft|m}}' and '1,130 ft (344.5m)'."""
    value = value or ''
    match = re.search(r'\{\{(?:convert|cvt)\|([\d.,]+)\|(m|ft)\b', value, re.I)
    if match:
        number = float(match[1].replace(',', ''))
        return round(number * (0.3048 if match[2].lower() == 'ft' else 1), 2)
    match = re.search(r'([\d.,]+)\s*(?:m\b|met)', value)
    return float(match[1].replace(',', '')) if match else None


def _year(value):
    match = re.search(r'\b(1[89]\d\d|20\d\d)\b', value or '')
    return int(match[1]) if match else None


def _name(value):
    """The first readable name in a value: a class template, a link, or plain text."""
    value = re.sub(r'\[\[(?:File|Image):[^\]]*\]\]', '', value or '')
    match = re.search(r'\{\{sclass2?\|([^|}]+)', value)
    if not match:
        match = re.search(r'\[\[(?:[^\]|]*\|)?([^\]|]+)\]\]', value)
    text = match[1] if match else re.sub(r'\{\{.*?\}\}', '', value, flags=re.S)
    text = re.sub(r"'{2,}|[\[\]{}*]", '', text).strip(' ,\n')
    return text.split('\n')[0][:100] or None


class ShipCollector(BaseCollector):
    """Collector for ship specifications from Wikipedia."""

    WIKIPEDIA_API = 'https://en.wikipedia.org/w/api.php'
    HEADERS = {'User-Agent': 'Histacruise/1.0 (cruise tracking app)'}
    PAUSE = 3  # seconds between lookups

    def __init__(self, db_session, logger=None):
        super().__init__(db_session, logger)
        if requests is None:
            raise ImportError("requests is required. Install with: pip install requests")

    def collect(self) -> bool:
        """
        Collect ship specifications for existing ships in the database.

        Returns:
            bool: True on success, False on failure
        """
        from Histacruise.app import CruiseHistory, Ship, ShipSpecification

        self.reset_stats()
        self.logger.info("Starting ship specification collection")

        # Get all ships that don't have specifications yet
        ships = self.db.query(Ship).outerjoin(ShipSpecification).filter(
            ShipSpecification.id == None
        ).all()

        if not ships:
            self.logger.info("All ships already have specifications")
            return True

        # Wikipedia limits how many lookups we get, so start with ships people have sailed on. The rest
        # are shuffled so that ships without a page can't hold up the others every time.
        sailed = {row.ship_id for row in self.db.query(CruiseHistory.ship_id).distinct()}
        random.shuffle(ships)
        ships.sort(key=lambda ship: ship.id not in sailed)

        self.logger.info(f"Found {len(ships)} ships without specifications")

        finished = True
        for ship in ships:
            self.stats['processed'] += 1
            try:
                specs = self._fetch_ship_specs(ship.name, ship.cruiseline.name if ship.cruiseline else None)
                if specs:
                    self._save_specs(ship.id, specs, ShipSpecification)
                    self.db.commit()
                    self.stats['added'] += 1
            except RateLimited as e:
                # Asking again right away makes it worse. The next daily run picks up where this one stopped.
                self.logger.warning(f"{e} Stopped after {self.stats['processed']} ships.")
                self.stats['errors'] += 1
                finished = False
                break
            except Exception as e:
                self.db.rollback()
                self.logger.error(f"Error fetching specs for {ship.name}: {e}")
                self.stats['errors'] += 1
            time.sleep(self.PAUSE)

        self.logger.info(
            f"Ship collection complete: {self.stats['processed']} processed, "
            f"{self.stats['added']} added, {self.stats['errors']} errors"
        )
        return finished

    def _fetch_ship_specs(self, ship_name: str, cruiseline_name: str = None) -> dict:
        """Find a ship's Wikipedia page and read its details, in one request."""
        response = requests.get(self.WIKIPEDIA_API, headers=self.HEADERS, timeout=15, params={
            'action': 'query', 'format': 'json', 'formatversion': 2,
            'generator': 'search', 'gsrsearch': f'{ship_name} cruise ship', 'gsrlimit': 3,
            'prop': 'revisions', 'rvprop': 'content', 'rvslots': 'main',
        })
        if response.status_code in (403, 429):
            raise RateLimited(f"Wikipedia refused the request ({response.status_code}).")
        response.raise_for_status()

        pages = response.json().get('query', {}).get('pages', [])
        for page in sorted(pages, key=lambda p: p.get('index', 99)):
            if 'revisions' not in page:
                continue
            content = page['revisions'][0]['slots']['main']['content']
            if self._is_ship_page(page['title'], content, ship_name, cruiseline_name):
                return self._parse_infobox(content)
        self.logger.debug(f"No Wikipedia page found for {ship_name}")
        return None

    @staticmethod
    def _is_ship_page(title: str, content: str, ship_name: str, cruiseline_name: str = None) -> bool:
        """True when the page is about this ship and not its class, its company or an older namesake."""
        plain = re.sub(r'\s*\(.*?\)', '', title).lower()
        plain = re.sub(r'^(?:ms|mv|mts|ss|gts)\s+', '', plain)
        if plain != ship_name.lower().strip():
            return False
        fields = _fields(content)
        if 'tonnage' not in fields and 'length' not in fields:
            return False
        if not cruiseline_name:
            return True
        people = f"{fields.get('operator', '')} {fields.get('owner', '')}".lower()
        return not people.strip() or cruiseline_name.lower().split()[0] in people

    def _parse_infobox(self, content: str) -> dict:
        """Read ship details from the box at the side of a Wikipedia page."""
        box = _fields(content)
        imo = re.search(r'IMO[^\d]{0,20}(\d{7})', box.get('identification', ''), re.I)
        ship_class = re.sub(r'(?:-class)?\s*cruise ship$', '', _name(box.get('class')) or '', flags=re.I)
        specs = {
            'gross_tonnage': _whole(box.get('tonnage')),
            'length_meters': _meters(box.get('length')),
            'beam_meters': _meters(box.get('beam')),
            'draft_meters': _meters(box.get('draft') or box.get('draught')),
            'passenger_capacity': _whole(box.get('capacity') or box.get('passengers')),
            'crew_capacity': _whole(box.get('crew')),
            'deck_count': _whole(box.get('decks')),
            'year_built': _year(box.get('completed')) or _year(box.get('launched')),
            'builder': _name(box.get('builder')),
            'ship_class': ship_class.strip(),
            'registry': _name(box.get('registry')),
            'imo_number': imo[1] if imo else None,
        }
        specs = {key: value for key, value in specs.items() if value}
        return specs or None

    def _save_specs(self, ship_id: int, specs: dict, ShipSpecification):
        """Save ship specifications to database."""
        spec = ShipSpecification(
            ship_id=ship_id,
            gross_tonnage=specs.get('gross_tonnage'),
            length_meters=specs.get('length_meters'),
            beam_meters=specs.get('beam_meters'),
            draft_meters=specs.get('draft_meters'),
            passenger_capacity=specs.get('passenger_capacity'),
            crew_capacity=specs.get('crew_capacity'),
            deck_count=specs.get('deck_count'),
            year_built=specs.get('year_built'),
            builder=specs.get('builder'),
            ship_class=specs.get('ship_class'),
            imo_number=specs.get('imo_number'),
            registry=specs.get('registry'),
            status='active',
            data_source='wikipedia'
        )
        self.db.add(spec)

    def update_ship_specs(self, ship_id: int) -> bool:
        """Update specifications for a specific ship."""
        from Histacruise.app import Ship, ShipSpecification

        ship = self.db.query(Ship).get(ship_id)
        if not ship:
            return False

        specs = self._fetch_ship_specs(ship.name, ship.cruiseline.name if ship.cruiseline else None)
        if not specs:
            return False

        existing = self.db.query(ShipSpecification).filter_by(ship_id=ship_id).first()
        if existing:
            for key, value in specs.items():
                if hasattr(existing, key) and value is not None:
                    setattr(existing, key, value)
            existing.last_updated = datetime.utcnow()
        else:
            self._save_specs(ship_id, specs, ShipSpecification)

        self.db.commit()
        return True
