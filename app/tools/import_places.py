"""Build the frozen v1 dictionary from the pinned wheel and demo allowlist."""
import hashlib, json, re, sys, unicodedata, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FAMILIAR = set("""london paris newyork madrid barcelona berlin munich rome venice milan naples
lisbon porto vienna prague warsaw athens dublin oslo helsinki zurich geneva brussels lyon
moscow kyiv istanbul tokyo osaka kyoto seoul shanghai beijing taipei hongkong bangkok
hanoi jakarta manila delhi mumbai kolkata chennai dubai doha riyadh jerusalem tehran
cairo nairobi lagos accra dakar capetown tunis kampala casablanca lima bogota quito
santiago havana saopaulo toronto ottawa montreal chicago boston seattle miami orlando
austin atlanta denver houston dallas lasvegas portland honolulu sydney perth auckland
melbourne brisbane edinburgh glasgow oxford pisa nice marrakesh amman baghdad karachi
dhaka kabul kathmandu lahore beirut budapest krakow hamburg manila bali macau""".split())

def key(name):
    return re.sub('[^a-z]', '', unicodedata.normalize('NFD', name).lower())

def build(wheel, source):
    assert hashlib.sha256(wheel.read_bytes()).hexdigest() == 'b830e8942f2d58c7e68782dcf4dff2ffe8c4104a35ee881ed1ad4023cefcdba4'
    assert hashlib.sha256(source.read_bytes()).hexdigest() == 'b4c3323e71a2c3eb1221faab52b947f075cf37bf030a8b624b0cee2f83880798'
    with zipfile.ZipFile(wheel) as archive:
        cities = json.loads(archive.read('geonamescache/data/cities15000.json'))
        countries = json.loads(archive.read('geonamescache/data/countries.json'))
    capitals = {(c['capital'], code) for code,c in countries.items()}
    lookup = {(c['name'], round(c['latitude'],3), round(c['longitude'],3)): c for c in cities.values()}
    rows = json.loads(source.read_text().split('=',1)[1].strip().rstrip(';'))
    records = []
    for name, region, lat, lon in rows:
        spelling = key(name)
        assert 4 <= len(spelling) <= 8
        tier = 0
        if region.startswith('City'):
            city = lookup[name,lat,lon]
            uid = 'geonames:' + str(city['geonameid'])
            capital = (name, city['countrycode']) in capitals
            tier = 1 if capital or city['population'] >= 250000 else 2
            if spelling in FAMILIAR and (capital or city['population'] >= 50000):
                tier = 0
        else:
            kind = {'US state':'us','Country / territory':'country','Continent':'continent'}[region]
            uid = kind + ':' + spelling
        records.append([name,region,lat,lon,uid,spelling,tier])
    assert len(set(r[4] for r in records)) == len(records)
    data = ',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in records)
    (ROOT/'public/places.js').write_text('const dictionaryVersion = "2026-12-25-v1";\nconst records = [\n'+data+'\n];\n')

if __name__ == '__main__':
    build(Path(sys.argv[1]), Path(sys.argv[2]))
