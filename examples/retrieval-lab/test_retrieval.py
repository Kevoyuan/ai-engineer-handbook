import json
from pathlib import Path
import unittest
from retrieval import Search, atlas_score, tokens, benchmark, INDEX, HERE


def row(h, text, title=''):
    return {'href':h,'titleEn':title,'titleZh':'','textEn':text,'textZh':''}

class RetrievalTests(unittest.TestCase):
    def test_phrase_vs_terms(self):
        engine=Search([row('a','annual leave policy'),row('b','unrelated payroll')])
        self.assertEqual(engine.search('policy annual', 'grep'),[])
        self.assertEqual(engine.search('policy annual','literal'),[])
        self.assertEqual(engine.search('policy annual','bm25')[0][0],'a')
    def test_cjk_bigrams(self):
        self.assertEqual(list(tokens('假期规定 BM25')), ['假期','期规','规定','bm25'])
    def test_literal_weights(self):
        self.assertEqual(atlas_score(row('a','policy guide',title='Policy'),'policy'),140+54)
    def test_no_match_and_empty(self):
        engine=Search([row('a','alpha')]); self.assertEqual(engine.search('ZZZZ'),[]); self.assertEqual(engine.search(''),[])
    def test_duplicate_section(self):
        with self.assertRaises(ValueError): Search([row('a','one'),row('a','two')])
    def test_published_labels_resolve(self):
        engine=Search(json.loads(INDEX.read_text())); cases=json.loads((HERE/'cases.json').read_text()); r=benchmark(engine,cases,1)
        self.assertEqual(len(cases),24)
        for stats in r.values():
            self.assertEqual(len(stats['details']),24)
            self.assertLessEqual(stats['hit_at_1'],stats['hit_at_5'])
            self.assertTrue(0 <= stats['mrr_at_5'] <= 1)
    def test_missing_label_fails_closed(self):
        with self.assertRaises(ValueError): benchmark(Search([row('a','alpha')]),[{'id':'q','relevant':['missing']}],1)

if __name__=='__main__': unittest.main()
