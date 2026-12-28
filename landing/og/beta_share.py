# Sets the social share tags (title, description, Open Graph, Twitter card) on the Beta download page and the Apps hub.
# Usage: python3 beta_share.py <beta clone>. Safe to run again: it replaces the <!--share--> block.
import re, sys
BETA = sys.argv[1]
GAME = 'https://apps.dijaedadula.com/games/barista-city/'
IMG = GAME + 'get/img/og-card-2.jpg'
# Facebook and Messenger cache a preview by its og:url. When the card changes, give it a new image file name
# and bump SHARE, so every link (plain get/ and challenge get/?c=...) points to a page Facebook hasn't cached yet.
SHARE = '?s=2'
T = "Can you pour the perfect latte? ☕ Play Barista City free"
D = "Pull the shot, steam the milk and pour your own latte art while the café line grows. Free to play on your phone, no app store needed."
ALT = "A smiling barista pours a rosetta latte next to a phone showing the Barista City café game"
def block(url, title, desc, site, canon=None):
    return f'''<!--share-->
<meta name="description" content="{desc}">
<link rel="canonical" href="{canon or url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{site}">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="{IMG}">
<meta property="og:image:secure_url" content="{IMG}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{ALT}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="{IMG}">
<meta name="twitter:image:alt" content="{ALT}">
<!--/share-->'''
def patch(p, title_tag, b):
    s = open(p, encoding='utf-8').read()
    s = re.sub(r'<title>.*?</title>', title_tag, s, count=1, flags=re.S)
    if '<!--share-->' in s:
        s = re.sub(r'<!--share-->.*?<!--/share-->', lambda m: b, s, count=1, flags=re.S)
    else:
        s = re.sub(r'\n<meta (name="description"|property="og:[^"]*"|name="twitter:[^"]*")[^>]*>', '', s)   # old tags
        s = s.replace('</title>\n', '</title>\n' + b + '\n', 1)
    open(p, 'w', encoding='utf-8').write(s)
# Download page (also what challenge links get/?c=... show)
patch(BETA + '/games/barista-city/get/index.html', '<title>Can you pour the perfect latte? · Barista City, free café game</title>',
      block(GAME + 'get/' + SHARE, T, D, 'Barista City', GAME + 'get/'))
# Apps hub
patch(BETA + '/index.html', '<title>Apps by Dijae</title>',
      block('https://apps.dijaedadula.com/' + SHARE, 'Free games and apps by Dijae · Play Barista City',
            'Start with Barista City: run a busy café, pull the shots and pour your own latte art. Free to play on your phone.', 'Apps by Dijae', 'https://apps.dijaedadula.com/'))
print('share tags set on get/ and the Apps hub')
