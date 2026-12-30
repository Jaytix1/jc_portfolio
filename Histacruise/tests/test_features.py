"""Tests for cruises, the homepage and the data pipeline. They use the same temporary database."""

import re
import unittest
from datetime import date, datetime, timedelta
from unittest import mock

from sqlalchemy import event

from test_security import PASSWORD, SecurityTests, hc

from HC_Pipeline.collectors import deals_collector, ship_collector

PAGE = """{{Infobox ship begin}}
{{Infobox ship characteristics
| class = {{sclass|Oasis|cruise ship}}
| builder = {{nowrap|[[Chantiers de l'Atlantique|Atlantique yard]],}} [[Saint-Nazaire]]
| completed = 23 March 2018<ref name="DNV" />
| identification = *{{IMO Number|9744001}}
| tonnage = * {{GT|228,081}}<ref name="DNV">{{DNV |id=34719}}</ref>
| length = 1,130 ft (344.5m)
| beam = {{convert|137|ft|m|abbr=on}}
| draught =
| draft = {{cvt|9.322|m|ftin}}<!-- 12 m -->
| decks = 18<ref name=factsheet />
| capacity = *5,518 passengers <small>(double occupancy)</small>
| operator = [[Royal Caribbean International]]
}}
Built in 1999."""


def foreign_keys_on(connection, _record):
    connection.execute('PRAGMA foreign_keys=ON')


class FeatureTests(SecurityTests):
    def setUp(self):
        hc_tables = (hc.CruisePort, hc.CruiseDeal, hc.StockPrice, hc.ShipSpecification)
        with hc.app.app_context():
            for table in hc_tables:
                table.query.delete()
            hc.db.session.commit()
        super().setUp()

    def add_cruise(self, client, ports, **extra):
        ship = hc.Ship.query.first()
        data = {'begindate': '2025-03-01', 'enddate': '2025-03-08', 'cruiseline_id': ship.cruiseline_id,
                'ship_id': ship.id, 'region_id': hc.Region.query.first().id, 'port_ids[]': ports, **extra}
        self.post(client, '/add_cruise', data)
        cruise = hc.CruiseHistory.query.order_by(hc.CruiseHistory.cruiseid.desc()).first()
        self.assertIsNotNone(cruise, 'the cruise was not saved')
        return cruise.cruiseid

    def stops(self, cruise):
        return [p.port_id for p in hc.CruisePort.query.filter_by(cruise_id=cruise).order_by(hc.CruisePort.visit_order)]

    def test_round_trip_keeps_the_return_port(self):
        client = self.sign_in('ann')[0]
        a, b = [p.id for p in hc.Port.query.limit(2)]
        cruise = self.add_cruise(client, [a, b, b, 'x', 999999, a])
        self.assertEqual(self.stops(cruise), [a, b, a])
        page = self.get(client, '/map').get_data(as_text=True)
        self.assertIn('<strong>2</strong> unique ports', page)
        self.assertNotIn('2 visits', page)
        self.assertRegex(self.get(client, '/timeline').get_data(as_text=True), r'>2 ports<')

    def test_deleting_a_cruise_clears_what_points_at_it(self):
        engine = hc.db.engine
        event.listen(engine, 'connect', foreign_keys_on)
        hc.db.session.remove()
        engine.dispose()
        try:
            client, cruise = self.sign_in('ann')[0], self.cruise(self.ann, 'public')
            self.post(client, '/set_countdown', {'cruise_id': cruise})
            self.post(client, f'/community/share-cruise/{cruise}', {'content': 'Look'})
            profile = hc.SocialProfile.query.filter_by(user_id=self.ann).first() or hc.SocialProfile(user_id=self.ann)
            profile.favorite_cruise_id = profile.sailing_status_cruise_id = cruise
            hc.db.session.add(profile)
            hc.db.session.commit()
            self.assertEqual(self.post(client, f'/delete_cruise/{cruise}').status_code, 302)
            self.assertIsNone(hc.db.session.get(hc.CruiseHistory, cruise))
            self.assertIsNone(hc.UserPreference.query.filter_by(user_id=self.ann).one().countdown_cruise_id)
            self.assertEqual(hc.SocialPost.query.one().shared_cruise_id, None)
            for url in ('/', '/community/', '/community/profile/ann'):
                self.assertEqual(self.get(client, url).status_code, 200, url)
        finally:
            event.remove(engine, 'connect', foreign_keys_on)
            hc.db.session.remove()
            engine.dispose()

    def test_stock_chart_shows_the_newest_days(self):
        start = date(2026, 1, 1)
        for n in range(45):
            for symbol in ('CCL', 'RCL', 'NCLH'):
                if (symbol, n) != ('RCL', 44):
                    hc.db.session.add(hc.StockPrice(symbol=symbol, date=start + timedelta(days=n), close_price=n))
        hc.db.session.commit()
        page = self.get(hc.app.test_client(), '/').get_data(as_text=True)
        labels = re.search(r'labels: (\[.*?\])', page)[1]
        self.assertEqual(labels.count(',') + 1, 30)
        self.assertIn('Feb 14', labels)
        self.assertNotIn('Jan 01', labels)
        self.assertRegex(page, r"line\('CCL', \[15\.0,.*44\.0\]")
        self.assertRegex(page, r"line\('RCL', \[15\.0,.*43\.0, null\]")

    def test_sample_deals_are_labeled_and_last(self):
        now = datetime(2026, 1, 1)
        hc.db.session.add_all([
            hc.CruiseDeal(title='Made up', price=1, source_url='https://line.example/a', source_name='Histacruise Deals', scraped_at=now),
            hc.CruiseDeal(title='Real one', price=2, source_url='https://line.example/b', source_name='A Line', scraped_at=now - timedelta(days=9))])
        hc.db.session.commit()
        page = self.get(hc.app.test_client(), '/').get_data(as_text=True)
        self.assertLess(page.index('Real one'), page.index('Made up'))
        self.assertEqual(page.count('Sample, not a real offer'), 1)
        self.assertNotIn('line.example/a', page)

    def test_samples_only_fill_an_empty_list(self):
        collector = deals_collector.DealsCollector(hc.db.session, feeds=[])
        with mock.patch.object(collector, '_scrape_deals_page'), mock.patch.object(collector, '_process_feed'):
            hc.db.session.add(hc.CruiseDeal(title='Real one', price=2, source_name='A Line', is_active=True))
            hc.db.session.commit()
            collector.collect()
            self.assertEqual(hc.CruiseDeal.query.count(), 1)
            hc.CruiseDeal.query.delete()
            collector.collect()
        self.assertGreater(hc.CruiseDeal.query.count(), 5)
        self.assertTrue(all(d.is_sample for d in hc.CruiseDeal.query))

    def test_ship_page_reading(self):
        collector = ship_collector.ShipCollector(hc.db.session)
        self.assertEqual(collector._parse_infobox(PAGE), {
            'gross_tonnage': 228081, 'length_meters': 344.5, 'beam_meters': 41.76, 'draft_meters': 9.32,
            'passenger_capacity': 5518, 'deck_count': 18, 'year_built': 2018, 'builder': 'Atlantique yard',
            'ship_class': 'Oasis', 'imo_number': '9744001'})
        self.assertEqual(collector._parse_infobox('| class = [[X|Breakaway Plus-class cruise ship]]'),
                         {'ship_class': 'Breakaway Plus'})
        self.assertIsNone(collector._parse_infobox('| class = [[cruise ship]]'))
        for title, line, right in (('Symphony of the Seas', 'Royal Caribbean', True), ('MS Symphony of the Seas (2018)', None, True),
                                   ('Oasis of the Seas', 'Royal Caribbean', False), ('Symphony of the Seas', 'Carnival Cruise Line', False)):
            self.assertEqual(collector._is_ship_page(title, PAGE, 'Symphony of the Seas', line), right, title)

    def test_ship_lookups_stop_when_refused(self):
        sailed = hc.Ship.query.order_by(hc.Ship.id.desc()).first()
        cruise = hc.db.session.get(hc.CruiseHistory, self.cruise(self.ann, 'private'))
        cruise.ship_id = sailed.id
        hc.db.session.commit()
        collector = ship_collector.ShipCollector(hc.db.session)
        with mock.patch.object(ship_collector.requests, 'get', return_value=mock.Mock(status_code=429)) as get:
            self.assertFalse(collector.collect())
        self.assertEqual(get.call_count, 1)
        self.assertIn(sailed.name, get.call_args.kwargs['params']['gsrsearch'])

    def test_ship_details_show_in_history(self):
        cruise = hc.db.session.get(hc.CruiseHistory, self.cruise(self.ann, 'public'))
        hc.db.session.add(hc.ShipSpecification(ship_id=cruise.ship_id, passenger_capacity=5518))
        hc.db.session.commit()
        self.assertIn('["Guests", "5,518"]', self.get(self.sign_in('ann')[0], '/history').get_data(as_text=True))

    def test_ship_lights_one_window_per_night(self):
        def cruise(start, nights):
            return hc.CruiseHistory(begindate=start, enddate=start + timedelta(days=nights), ship=hc.Ship(name='A Ship'))
        today = datetime.now().date()
        ship = hc.ship_windows([cruise(today + timedelta(days=9), 7), cruise(today - timedelta(days=3), 7), cruise(date(2020, 1, 1), 5)])
        self.assertEqual((ship['nights'], ship['lit'], ship['per'], len(ship['windows'])), (8, 8, 1, 60))
        self.assertEqual(ship['windows'][0]['title'], 'A Ship, Jan 2020')
        long = hc.ship_windows([cruise(date(2020, 1, 1), 130)])
        self.assertEqual((long['nights'], long['per'], long['lit']), (130, 3, 44))
        self.assertEqual(hc.ship_windows([])['lit'], 0)
        hc.db.session.rollback()

    def test_first_reaction_has_a_counter(self):
        hc.db.session.add(hc.SocialPost(user_id=self.ann, content='Hello'))
        hc.db.session.commit()
        self.assertIn('reaction-trigger-count"></span>', self.get(self.sign_in('ann')[0], '/community/').get_data(as_text=True))

    def test_pages_fit_phones(self):
        page = self.get(hc.app.test_client(), '/').get_data(as_text=True)
        self.assertIn('name="viewport"', page)
        self.assertLess(page.index('</head>'), page.index('class="sky"'))
        for picture in set(re.findall(r'/static/(images/[\w/]+\.\w+)', page)):
            self.assertEqual(self.get(hc.app.test_client(), '/static/' + picture).status_code, 200, picture)


# The security tests already run from their own file.
for _name in [n for n in dir(SecurityTests) if n.startswith('test_')]:
    setattr(FeatureTests, _name, None)
del SecurityTests

if __name__ == '__main__':
    unittest.main()