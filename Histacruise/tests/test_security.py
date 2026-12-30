"""Account security tests. They use a temporary database: python -m unittest discover tests"""

import io
import os
import re
import sys
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

_folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ.update({
    'DATABASE_URL': 'sqlite:///' + (Path(_folder.name) / 'test.db').as_posix(),
    'SECRET_KEY': 'only-for-these-tests-0123456789abcdef',
    'HISTACRUISE_PIPELINE': 'off',
    'ADMIN_USERNAMES': 'captain',
})
os.environ.pop('RENDER', None)
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import app as hc
import security

PASSWORD = 'blue-anchor-77'
PNG = b'\x89PNG\r\n\x1a\n' + b'0' * 40


class SecurityTests(unittest.TestCase):
    def setUp(self):
        self.context = hc.app.app_context()
        self.context.push()
        for table in (hc.LoginAttempt, hc.CruisePhoto, hc.UserPreference, hc.SocialPost, hc.UserFollow, hc.UserBlock,
                      hc.UserBadge, hc.SocialProfile, hc.CruiseHistory, hc.User):
            table.query.delete()
        hc.db.session.commit()
        self.ann, self.bob = self.member('ann'), self.member('bob')

    def tearDown(self):
        hc.db.session.remove()
        self.context.pop()

    # ---- helpers ----
    def member(self, name):
        user = hc.User(username=name, email=f'{name}@example.com')
        user.set_password(PASSWORD)
        hc.db.session.add(user)
        hc.db.session.commit()
        return user.id

    def request(self, client, method, url, **options):
        # A fresh app context for each request, the way a real server works.
        self.context.pop()
        try:
            return getattr(client, method)(url, **options)
        finally:
            self.context = hc.app.app_context()
            self.context.push()

    def get(self, client, url):
        return self.request(client, 'get', url)

    def post(self, client, url, data=None, **options):
        page = self.get(client, '/about').get_data(as_text=True)
        token = re.search(r'csrf-token" content="([^"]+)', page)[1]
        return self.request(client, 'post', url, data=data or {}, headers={'X-CSRFToken': token}, **options)

    def sign_in(self, name, password=PASSWORD, client=None):
        client = client or hc.app.test_client()
        return client, self.post(client, '/login', {'username': name, 'password': password})

    def cruise(self, owner, visibility, days=5):
        ship = hc.Ship.query.first()
        start = date.today() + timedelta(days=days)
        cruise = hc.CruiseHistory(begindate=start, enddate=start + timedelta(days=7), ship_id=ship.id,
                                  cruiseline_id=ship.cruiseline_id, region_id=hc.Region.query.first().id,
                                  user_id=owner, visibility=visibility)
        hc.db.session.add(cruise)
        hc.db.session.flush()
        hc.db.session.add(hc.CruisePhoto(cruise_id=cruise.cruiseid, filename=f'{cruise.cruiseid}.png',
                                         original_filename='a.png', image_data=PNG, image_mimetype='image/png'))
        hc.db.session.commit()
        return cruise.cruiseid

    # ---- signing in ----
    def test_every_page_opens(self):
        client, response = self.sign_in('ann')
        self.assertEqual(response.status_code, 302)
        self.cruise(self.ann, 'public')
        for url in ('/', '/about', '/history', '/timeline', '/map', '/statistics', '/account', '/community/',
                    '/community/discover', '/community/notifications', '/community/profile/ann', '/community/profile/bob'):
            self.assertEqual(self.get(client, url).status_code, 200, url)

    def test_email_sign_in(self):
        self.assertEqual(self.sign_in('ANN@example.com')[1].status_code, 302)

    def test_wrong_passwords_pause_sign_in(self):
        for _ in range(5):
            self.assertEqual(self.sign_in('ann', 'wrong')[1].status_code, 401)
        self.assertEqual(self.sign_in('ann')[1].status_code, 429)
        self.assertEqual(self.sign_in('ann@example.com')[1].status_code, 429)
        self.assertEqual(self.sign_in('bob')[1].status_code, 302)

    def test_register_rules(self):
        def register(name, email, password):
            return self.post(hc.app.test_client(), '/register', {
                'username': name, 'email': email, 'password': password, 'confirm password': password}).status_code
        self.assertEqual(register('cat', 'cat@example.com', 'x'), 400)
        self.assertEqual(register('cat', 'cat@example.com', 'my-cat-is-here'), 400)
        self.assertEqual(register("');alert(1)//", 'cat@example.com', PASSWORD), 400)
        self.assertEqual(register('cat', 'Ann@Example.com', PASSWORD), 400)
        self.assertEqual(register('ANN', 'cat@example.com', PASSWORD), 400)
        self.assertEqual(register('cat', 'cat@example.com', PASSWORD), 302)

    def test_only_local_redirects(self):
        for bad in ('//evil.example', '/\\evil.example', 'https://evil.example', '/\t/evil.example', '', None):
            self.assertIsNone(security.safe_next(bad))
        self.assertEqual(security.safe_next('/history?a=1'), '/history?a=1')

    # ---- sessions ----
    def test_password_change_signs_out_other_devices(self):
        first, second = self.sign_in('ann')[0], self.sign_in('ann')[0]
        self.post(first, '/account/password', {'current_password': 'wrong', 'new_password': 'green-harbor-88',
                                               'confirm_new_password': 'green-harbor-88'})
        self.assertEqual(self.get(second, '/account').status_code, 200)
        self.post(first, '/account/password', {'current_password': PASSWORD, 'new_password': 'green-harbor-88',
                                               'confirm_new_password': 'green-harbor-88'})
        self.assertEqual(self.get(first, '/account').status_code, 200)
        self.assertEqual(self.get(second, '/account').status_code, 302)
        self.assertEqual(self.sign_in('ann', 'green-harbor-88')[1].status_code, 302)

    def test_sign_out_others(self):
        first, second = self.sign_in('ann')[0], self.sign_in('ann')[0]
        self.post(first, '/account/sign-out-others', {'current_password': PASSWORD})
        self.assertEqual(self.get(first, '/account').status_code, 200)
        self.assertEqual(self.get(second, '/account').status_code, 302)

    def test_demo_password_is_fixed(self):
        hc.db.session.get(hc.User, self.ann).email = 'demo@histacruise.com'
        hc.db.session.commit()
        client = self.sign_in('ann')[0]
        self.assertEqual(self.post(client, '/account/password', {'current_password': PASSWORD}).status_code, 403)

    def test_requests_need_a_token(self):
        client = self.sign_in('ann')[0]
        self.request(client, 'post', '/logout')
        self.assertEqual(self.get(client, '/account').status_code, 200)
        self.assertEqual(self.get(client, '/logout').status_code, 405)
        self.post(client, '/logout')
        self.assertEqual(self.get(client, '/account').status_code, 302)

    def test_cookie_and_headers(self):
        response = self.sign_in('ann')[1]
        cookie = response.headers['Set-Cookie']
        self.assertIn('HttpOnly', cookie)
        self.assertIn('SameSite=Lax', cookie)
        self.assertEqual(response.headers['X-Frame-Options'], 'DENY')

    def test_hosted_app_needs_a_key(self):
        saved = os.environ.pop('SECRET_KEY')
        try:
            with self.assertRaises(RuntimeError):
                security.load_secret_key(_folder.name, hosted=True)
            local = security.load_secret_key(_folder.name, hosted=False)
            self.assertEqual(len(local), 64)
            self.assertEqual(local, security.load_secret_key(_folder.name, hosted=False))
        finally:
            os.environ['SECRET_KEY'] = saved

    # ---- privacy ----
    def test_photo_privacy(self):
        public, friends, private = (self.cruise(self.ann, v) for v in ('public', 'followers', 'private'))
        ann, bob = self.sign_in('ann')[0], self.sign_in('bob')[0]

        def status(client, cruise):
            return self.get(client, f'/uploads/cruise_photos/{cruise}.png').status_code
        self.assertEqual(status(hc.app.test_client(), public), 302)
        self.assertEqual([status(ann, c) for c in (public, friends, private)], [200, 200, 200])
        self.assertEqual([status(bob, c) for c in (public, friends, private)], [200, 404, 404])
        hc.db.session.add(hc.UserFollow(follower_id=self.bob, following_id=self.ann, status='accepted'))
        hc.db.session.commit()
        self.assertEqual([status(bob, c) for c in (public, friends, private)], [200, 200, 404])
        hc.db.session.add(hc.UserBlock(blocker_id=self.ann, blocked_id=self.bob))
        hc.db.session.commit()
        self.assertEqual(status(bob, public), 404)

    def test_private_cruise_stays_out_of_posts_and_profiles(self):
        cruise = self.cruise(self.ann, 'public')
        ann, bob = self.sign_in('ann')[0], self.sign_in('bob')[0]
        self.post(ann, f'/community/share-cruise/{cruise}', {'content': 'Look'})
        self.assertIn('social-shared-cruise', self.get(bob, '/community/').get_data(as_text=True))
        hc.db.session.get(hc.CruiseHistory, cruise).visibility = 'private'
        hc.db.session.commit()
        self.assertNotIn('social-shared-cruise', self.get(bob, '/community/').get_data(as_text=True))
        self.assertNotIn('Setting sail soon', self.get(bob, '/community/profile/ann').get_data(as_text=True))
        self.assertIn('Setting sail soon', self.get(ann, '/community/profile/ann').get_data(as_text=True))
        self.post(ann, f'/community/share-cruise/{cruise}')
        self.assertEqual(hc.SocialPost.query.count(), 1)

    def test_countdown_needs_own_cruise(self):
        cruise = self.cruise(self.ann, 'private')
        self.assertEqual(self.post(self.sign_in('bob')[0], '/set_countdown', {'cruise_id': cruise}).status_code, 404)
        self.assertEqual(self.post(self.sign_in('ann')[0], '/set_countdown', {'cruise_id': cruise}).status_code, 204)

    def test_block_covers_profile_and_posts(self):
        post = hc.SocialPost(user_id=self.ann, content='Hello')
        hc.db.session.add_all([post, hc.UserBlock(blocker_id=self.ann, blocked_id=self.bob)])
        hc.db.session.commit()
        url, bob = f'/community/post/{post.id}', self.sign_in('bob')[0]
        self.assertEqual(self.get(bob, '/community/profile/ann').status_code, 302)
        self.assertEqual(self.get(bob, url).status_code, 404)
        for action in ('like', 'react', 'comment'):
            self.assertEqual(self.post(bob, f'{url}/{action}', {'content': 'x', 'reaction_type': 'heart'}).status_code, 404)

    # ---- content ----
    def test_uploads_must_be_pictures(self):
        cruise, client = self.cruise(self.ann, 'public'), self.sign_in('ann')[0]

        def upload(data):
            return self.post(client, f'/upload_photos/{cruise}', {'photos': (io.BytesIO(data), 'x.png')},
                             content_type='multipart/form-data').get_json()['count']
        self.assertEqual(upload(b'<script>alert(1)</script>'), 0)
        self.assertEqual(upload(PNG), 1)

    def test_port_names_cannot_run_code(self):
        client, name = self.sign_in('ann')[0], '</script><img src=x onerror=alert(1)>'
        response = self.post(client, '/add_port', {'name': name, 'country': '\\', 'latitude': '1', 'longitude': '1'})
        self.assertEqual(response.status_code, 200)
        page = self.get(client, '/history').get_data(as_text=True)
        self.assertNotIn('<img src=x', page)
        self.assertIn(r'\u003cimg src=x', page)
        hc.Port.query.filter_by(name=name).delete()
        hc.db.session.commit()

    def test_notes_keep_their_words(self):
        self.assertEqual(hc.sanitize_text(' Dinner conversation = great '), 'Dinner conversation = great')

    def test_only_admins_run_the_pipeline(self):
        client = self.sign_in('ann')[0]
        self.assertEqual(self.get(client, '/admin/run-pipeline').status_code, 405)
        self.assertEqual(self.post(client, '/admin/run-pipeline').status_code, 403)
        self.member('captain')
        self.assertIn('/admin/run-pipeline', self.get(self.sign_in('captain')[0], '/account').get_data(as_text=True))


if __name__ == '__main__':
    unittest.main()
