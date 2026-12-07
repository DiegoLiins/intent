#!/usr/bin/env python3
"""Gera data/reais/*.json com restaurantes reais do OpenStreetMap (licença ODbL).

Uso:
  pip install osmium
  # baixe os extratos do Geofabrik (download.geofabrik.de/south-america/brazil):
  #   sudeste-latest.osm.pbf (SP, RJ, BH) e nordeste-latest.osm.pbf (Recife)
  # e os contornos das cidades do Nominatim (um JSON por cidade, com polygon_geojson=1).
  python3 scripts/gerar-restaurantes-reais.py PASTA_COM_OS_ARQUIVOS

Só copia o que está no OpenStreetMap: não cria notas, preços nem horários.
"""
import json, math, os, sys
from datetime import date
import osmium

CIDADES = {
    'sao-paulo': {'nome': 'São Paulo', 'uf': 'SP', 'pbf': 'sudeste.pbf'},
    'rio-de-janeiro': {'nome': 'Rio de Janeiro', 'uf': 'RJ', 'pbf': 'sudeste.pbf'},
    'recife': {'nome': 'Recife', 'uf': 'PE', 'pbf': 'nordeste.pbf'},
    'belo-horizonte': {'nome': 'Belo Horizonte', 'uf': 'MG', 'pbf': 'sudeste.pbf'},
}
# Valores de "cuisine" do OSM para cada categoria do INTENT (iguais a COZINHAS_INTENT em js/places.js).
CATEGORIAS = {
    'italiano': {'italian', 'pasta'}, 'japones': {'japanese', 'sushi', 'ramen'},
    'brasileiro': {'brazilian', 'regional', 'steak_house', 'barbecue'}, 'mexicano': {'mexican', 'tex-mex'},
    'hamburgueria': {'burger'}, 'pizzaria': {'pizza'}, 'saudavel': {'healthy', 'salad', 'vegetarian', 'vegan', 'juice', 'poke'},
    'chines': {'chinese'}, 'arabe': {'arab', 'lebanese', 'turkish', 'kebab'}, 'frutos-do-mar': {'seafood', 'fish'},
}
CARACTERISTICAS = {
    'vegano': lambda t: t.get('diet:vegan') in ('yes', 'only', 'limited'),
    'vegetariano': lambda t: t.get('diet:vegetarian') in ('yes', 'only', 'limited'),
    'ar-livre': lambda t: t.get('outdoor_seating') == 'yes',
    'acessivel': lambda t: t.get('wheelchair') in ('yes', 'designated'),
    'wifi': lambda t: t.get('internet_access') in ('wlan', 'yes', 'wifi'),
    'pet': lambda t: t.get('dog') in ('yes', 'leashed'),
    'delivery': lambda t: t.get('delivery') == 'yes',
}
LUGARES = {'suburb', 'neighbourhood', 'quarter'}


def aneis(geo):
    polys = geo['coordinates'] if geo['type'] == 'MultiPolygon' else [geo['coordinates']]
    return [[[tuple(p) for p in anel] for anel in poly] for poly in polys]


def dentro_anel(x, y, anel):
    d = False
    j = len(anel) - 1
    for i in range(len(anel)):
        xi, yi = anel[i]; xj, yj = anel[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            d = not d
        j = i
    return d


def dentro(x, y, polys):
    return any(dentro_anel(x, y, p[0]) and not any(dentro_anel(x, y, b) for b in p[1:]) for p in polys)


def texto(v, maximo=120):
    return ' '.join(v.split())[:maximo] if v and v.strip() else None


class Leitor(osmium.SimpleHandler):
    def __init__(self, cidades):
        super().__init__()
        self.cidades = cidades
        self.restaurantes = {c: [] for c in cidades}
        self.lugares = {c: [] for c in cidades}

    def cidade(self, lon, lat):
        for cid, c in self.cidades.items():
            s, n, w, e = c['bbox']
            if s <= lat <= n and w <= lon <= e and dentro(lon, lat, c['polys']):
                return cid
        return None

    def registrar(self, tipo, ident, tags, lon, lat):
        t = {k: v for k, v in tags}
        if t.get('place') in LUGARES and t.get('name') and tipo == 'n':
            cid = self.cidade(lon, lat)
            if cid: self.lugares[cid].append((t['name'], lon, lat))
            return
        if t.get('amenity') not in ('restaurant', 'fast_food') or not t.get('name'):
            return
        if t['amenity'] == 'fast_food' and not t.get('cuisine'):
            return
        cid = self.cidade(lon, lat)
        if not cid:
            return
        cozinhas = [c.strip().lower() for c in t.get('cuisine', '').split(';') if c.strip()][:5]
        rua = texto(t.get('addr:street'))
        site = t.get('website') or t.get('contact:website') or ''
        self.restaurantes[cid].append({
            'id': f'osm-{tipo}{ident}',
            'nome': texto(t['name'], 80),
            'tipo': 'restaurante' if t['amenity'] == 'restaurant' else 'lanchonete',
            'cozinhas': cozinhas,
            'categorias': [k for k, v in CATEGORIAS.items() if v & set(cozinhas)],
            'endereco': f"{rua}, {t['addr:housenumber']}" if rua and t.get('addr:housenumber') else rua,
            'bairro': texto(t.get('addr:suburb'), 60),
            'bairroAproximado': False,
            'lat': round(lat, 5), 'lng': round(lon, 5),
            'horario': texto(t.get('opening_hours'), 160),
            'telefone': texto(t.get('phone') or t.get('contact:phone'), 40),
            'site': site.strip() if site.strip().startswith(('http://', 'https://')) and len(site) < 200 else None,
            'caracteristicas': [k for k, f in CARACTERISTICAS.items() if f(t)],
            'osm': f"{'node' if tipo == 'n' else 'way'}/{ident}",
        })

    def node(self, n):
        if ('amenity' in n.tags or 'place' in n.tags) and n.location.valid():
            self.registrar('n', n.id, n.tags, n.location.lon, n.location.lat)

    def way(self, w):
        if not w.tags or not (w.tags.get('amenity') in ('restaurant', 'fast_food')):
            return
        pts = [(nd.lon, nd.lat) for nd in w.nodes if nd.location.valid()]
        if pts:
            self.registrar('w', w.id, w.tags, sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))


def km(a, b):
    dx = (a[0] - b[0]) * 111.32 * math.cos(math.radians(a[1])); dy = (a[1] - b[1]) * 110.57
    return math.hypot(dx, dy)


def main(pasta):
    saida = os.path.join(os.path.dirname(__file__), '..', 'data', 'reais')
    os.makedirs(saida, exist_ok=True)
    indice = []
    for pbf in sorted({c['pbf'] for c in CIDADES.values()}):
        cidades = {}
        for cid, c in CIDADES.items():
            if c['pbf'] != pbf: continue
            nom = json.load(open(os.path.join(pasta, f'{cid}.json')))[0]
            s, n, w, e = map(float, nom['boundingbox'])
            cidades[cid] = {'bbox': (s, n, w, e), 'polys': aneis(nom['geojson'])}
        leitor = Leitor(cidades)
        leitor.apply_file(os.path.join(pasta, pbf), locations=True)
        for cid in cidades:
            itens, lugares = leitor.restaurantes[cid], leitor.lugares[cid]
            for r in itens:
                if not r['bairro'] and lugares:
                    nome, lon, lat = min(lugares, key=lambda p: km((r['lng'], r['lat']), (p[1], p[2])))
                    if km((r['lng'], r['lat']), (lon, lat)) <= 2:
                        r['bairro'], r['bairroAproximado'] = nome, True
            itens.sort(key=lambda r: (r['bairro'] or '~', r['nome']))
            meta = {
                'cidade': CIDADES[cid]['nome'], 'uf': CIDADES[cid]['uf'], 'total': len(itens),
                'fonte': 'OpenStreetMap (Geofabrik)', 'licenca': 'ODbL 1.0 — © colaboradores do OpenStreetMap',
                'atualizadoEm': date.today().isoformat(),
                'observacao': 'Dados reais e colaborativos. Não incluem notas nem preços; horários e características só aparecem quando informados no OpenStreetMap.',
            }
            with open(os.path.join(saida, f'{cid}.json'), 'w', encoding='utf-8') as f:
                json.dump({'_meta': meta, 'itens': [{k: v for k, v in r.items() if v not in (None, [], False)} for r in itens]}, f, ensure_ascii=False, separators=(',', ':'))
            bairros = sorted({r['bairro'] for r in itens if r.get('bairro')})
            indice.append({'id': cid, 'nome': CIDADES[cid]['nome'], 'uf': CIDADES[cid]['uf'], 'total': len(itens), 'bairros': bairros})
            print(cid, len(itens), 'restaurantes,', len(bairros), 'bairros')
    ordem = list(CIDADES)
    indice.sort(key=lambda c: ordem.index(c['id']))
    with open(os.path.join(saida, 'indice.json'), 'w', encoding='utf-8') as f:
        json.dump({'_meta': {'fonte': 'OpenStreetMap', 'atualizadoEm': date.today().isoformat()}, 'cidades': indice}, f, ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
