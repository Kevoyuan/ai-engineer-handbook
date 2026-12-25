"""Offline, dependency-free retrieval lab on the Atlas section index."""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
import hashlib
import json
import math
from pathlib import Path
import re
import statistics
import time

HERE = Path(__file__).resolve().parent
INDEX = HERE.parents[1] / 'preview/handbook-custom/public/content/search-index.json'
TOKEN = re.compile(r'[a-z0-9]+(?:[-_][a-z0-9]+)*|[\u3400-\u9fff]+', re.I)


def tokens(text):
    """Latin terms + overlapping CJK bigrams; no query-specific aliases."""
    for match in TOKEN.finditer(text.lower()):
        word = match.group()
        if '\u3400' <= word[0] <= '\u9fff':
            yield from (word[i:i+2] for i in range(len(word)-1)) if len(word) > 1 else (word,)
        else:
            yield word


def field_score(value, query, exact, starts, contains):
    v = value.lower()
    if v == query:
        return exact
    if v.startswith(query):
        return starts
    i = v.find(query)
    return 0 if i < 0 else contains + max(0, 12 - i // 24)


def atlas_score(row, q, en=True):
    # Mirrors scoreSearchEntry in src/main.tsx; excludes separate Concept results.
    a, b = ('En', 'Zh') if en else ('Zh', 'En')
    return sum(field_score(row[key], q, *w) for key, w in [
        ('title'+a, (140, 118, 92)), ('title'+b, (118, 98, 76)),
        ('text'+a, (62, 54, 46)), ('text'+b, (42, 36, 30))])


class Search:
    def __init__(self, rows):
        self.rows = {r['href']: r for r in rows}
        if len(rows) != len(self.rows):
            raise ValueError('duplicate section href')
        self.postings = defaultdict(dict)
        self.lengths = {}
        for href, row in self.rows.items():
            terms = Counter(tokens(' '.join(row[k] for k in ('titleEn','titleZh','textEn','textZh'))))
            self.lengths[href] = sum(terms.values())
            for term, freq in terms.items():
                self.postings[term][href] = freq
        self.avg = statistics.mean(self.lengths.values()) if self.lengths else 1

    def search(self, query, method='bm25', k=5, en=True):
        q = query.strip().lower()
        if not q or k < 1:
            return []
        scores = {}
        if method == 'literal':
            scores = {h: atlas_score(r, q, en) for h,r in self.rows.items()}
        elif method == 'grep':
            # Exact case-insensitive substring scan, like grep -Fi; unranked, source order.
            return [(h, 1.0) for h,r in self.rows.items() if any(q in r[f].lower() for f in ('titleEn','titleZh','textEn','textZh'))][:k]
        elif method == 'bm25':
            n = len(self.rows)
            for term in sorted(set(tokens(q))):
                posting = self.postings.get(term, {})
                if not posting:
                    continue
                idf = math.log1p((n-len(posting)+0.5)/(len(posting)+0.5))
                for h, freq in posting.items():
                    denom = freq + 1.2*(0.25 + 0.75*self.lengths[h]/max(1,self.avg))
                    scores[h] = scores.get(h, 0) + idf * freq * 2.2 / denom
        else:
            raise ValueError(f'unknown method {method}')
        return sorted(((h,s) for h,s in scores.items() if s > 0), key=lambda x:(-x[1],x[0]))[:k]


def benchmark(engine, cases, repeats=10):
    result = {}
    for c in cases:
        if not c['relevant'] or not all(h in engine.rows for h in c['relevant']):
            raise ValueError(f"unknown/missing relevance label for {c['id']}")
    for method in ('grep','literal','bm25'):
        details, timings = [], []
        for c in cases:
            for _ in range(repeats):
                start=time.perf_counter_ns()
                hits=engine.search(c['query'],method,5,c['lang']=='en')
                timings.append((time.perf_counter_ns()-start)/1e6)
            found=[h for h,_ in hits]
            rank=next((i+1 for i,h in enumerate(found) if h in c['relevant']),None)
            chars=sum(len(engine.rows[h]['textEn' if c['lang']=='en' else 'textZh']) for h in found)
            details.append({'id':c['id'],'query':c['query'],'kind':c['kind'],'rank':rank,'retrieved':found,'context_chars':chars})
        count=len(details)
        result[method]={'hit_at_1':sum(d['rank']==1 for d in details)/count,
                        'hit_at_5':sum(d['rank'] is not None for d in details)/count,
                        'mrr_at_5':sum(1/d['rank'] if d['rank'] else 0 for d in details)/count,
                        'median_query_ms':statistics.median(timings),
                        'p95_query_ms':sorted(timings)[math.ceil(.95*len(timings))-1],
                        'mean_context_chars':statistics.mean(d['context_chars'] for d in details),
                        'details':details}
    return result


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--index',type=Path,default=INDEX)
    sub=parser.add_subparsers(dest='command',required=True)
    query=sub.add_parser('search'); query.add_argument('query'); query.add_argument('--method',choices=['grep','literal','bm25'],default='bm25'); query.add_argument('-k',type=int,default=5); query.add_argument('--lang',choices=['zh','en'],default='en')
    read=sub.add_parser('read'); read.add_argument('href'); read.add_argument('--lang',choices=['zh','en'],default='en')
    bench=sub.add_parser('bench'); bench.add_argument('--cases',type=Path,default=HERE/'cases.json'); bench.add_argument('--out',type=Path); bench.add_argument('--repeats',type=int,default=10)
    args=parser.parse_args(); raw=args.index.read_bytes(); start=time.perf_counter_ns(); engine=Search(json.loads(raw)); build_ms=(time.perf_counter_ns()-start)/1e6
    if args.command=='search':
        out=[{'href':h,'score':s,'title':engine.rows[h]['titleEn' if args.lang=='en' else 'titleZh']} for h,s in engine.search(args.query,args.method,args.k,args.lang=='en')]
    elif args.command=='read':
        if args.href not in engine.rows:
            parser.error('unknown section href')
        row=engine.rows[args.href]; out={'href':args.href,'text':row['textEn' if args.lang=='en' else 'textZh']}
    else:
        if args.repeats<1: parser.error('repeats must be positive')
        cases_raw=args.cases.read_bytes(); cases=json.loads(cases_raw)
        out={'scope':'section retrieval only; no model, vectors, answer judging or token billing', 'index_sha256':hashlib.sha256(raw).hexdigest(),'cases_sha256':hashlib.sha256(cases_raw).hexdigest(),'sections':len(engine.rows),'questions':len(cases),'warm_repeats':args.repeats,'index_load_and_build_ms':build_ms,'methods':benchmark(engine,cases,args.repeats)}
        if args.out: args.out.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(out,ensure_ascii=False,indent=2))

if __name__=='__main__': main()
