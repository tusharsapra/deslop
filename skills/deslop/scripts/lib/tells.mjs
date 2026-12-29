// Wording signs that a text was written by AI. Each finding quotes the real text, so a fix is never generic.
// "weight: 2" marks things that should never reach a client; the rest only matter in clusters.

export const words = (t) => t.match(/[\p{L}\p{N}][\p{L}\p{N}'’\-]*/gu) || [];

const ABBR = /\b(Mr|Mrs|Ms|Dr|Prof|St|vs|etc|e\.g|i\.e|U\.S|U\.K|Inc|Ltd|Pvt|Co|No|Nos|al|Fig|Rs|approx|dept|est)\./gi;
export const sentences = (t) => t.replace(ABBR, (m) => m.slice(0, -1) + '\u2024')
  .split(/(?<=[.!?]["”’)\]]?)\s+(?=["“‘(\[]?[\p{Lu}\p{N}])|\n+/u)
  .map((s) => s.replace(/\u2024/g, '.').trim()).filter((s) => words(s).length);

const NOT_TAIL = 'during|according|including|excluding|being|having|something|anything|everything|nothing|morning|evening|spring|string|king|thing|marketing|advertising|engineering|manufacturing|accounting|banking|housing|training|pricing|testing|building|hosting|branding|onboarding|reporting|billing|cooking|cleaning|shopping|printing|staffing|recruiting|planning|funding|lending|trading|clothing|catering|consulting|outsourcing|landscaping|parking|plumbing|roofing|tracking|messaging|meeting|wedding|painting|filing|packaging|shipping|messaging|scheduling|publishing|editing|writing|reading|gaming|streaming|processing|programming|coding|mining|farming|fishing|dining|lighting|heating|cooling|wiring|bedding|seating|ceiling|pudding|dressing|filling|topping|inviting|engaging|exciting|existing|leading|growing|outstanding|interesting|amazing|stunning|charming|relaxing|lasting|ongoing|upcoming|remaining|compelling|competing|emerging|changing|increasing|surprising|promising|demanding|challenging';

export const FAMILIES = [
  { id: 'leftover', name: 'Chatbot leftovers', weight: 2, fix: 'Delete it, or fill the gap with the real detail.', re: [
    /\b(i hope this helps|as an ai\b|as a large language model|i cannot browse|my knowledge cutoff|feel free to (?:adjust|modify|customi[sz]e|personali[sz]e|tweak|edit|reach out if you)|let me know if you(?:'d|’d| would)? (?:like|want|need)|would you like me to|here(?:'s|’s| is) (?:a|an|the|your) (?:revised|polished|draft|rewritten|professional|concise|compelling|updated)\b|here(?:'s|’s| is) (?:a|an|the|your) (?:[\w-]+ ){0,4}(?:blog post|post|draft|version|email|article|template|summary|proposal|caption|outline)\b(?= (?:on|for|about|that|with|based|you)|[:.])|(?:matching|as per|per|following) (?:the )?(?:template|prompt|your) (?:guidelines|instructions|request))/gi,
    /^(certainly|absolutely|sure|of course|great question)[!,.]/gim,
    /\[(?:your|insert|company|client|name|date|link|add|enter|contact|phone|email|address|city|x+)\b[^\]\n]{0,40}\]/gi,
    /\b(oaicite|contentReference|turn\d+(?:search|view|news)\d*|citeturn\w*|utm_source=(?:chatgpt|openai)[\w.]*|lorem ipsum)\b/gi] },
  { id: 'dash', name: 'Dashes as an all-purpose connector', fix: 'Full stop, comma, colon or brackets, whichever fits the meaning.', re: [
    /—/g, /(?<=[\p{L}\p{N},)"”]) (?:–|--) (?=\S)/gu, /(?<=\p{L})--(?=\p{L})/gu] },
  { id: 'phrase', name: 'Stock phrases', fix: 'Cut it. If the sentence still says something, keep the rest.', re: [
    /\b(in today['’]s (?:[\w-]+,? ){0,3}(?:world|age|era|landscape|market|environment|economy|marketplace)|in (?:an|the) (?:ever|constantly|rapidly)[- ][\w-]+|in the (?:world|realm) of|when it comes to|at the end of the day|(?:plays?|playing) an? (?:\w+ )?(?:crucial|vital|key|pivotal|significant|critical|important|essential) role|(?:a|stands? as a) testament to|(?:to|at) the next level|look no further|unlock(?:s|ing)? (?:the |your |their |its |new |full |true |greater )*(?:power|potential|value|growth|opportunit\w+|possibilit\w+|insights?)|game[- ]chang(?:er|ing)|cutting[- ]edge|state[- ]of[- ]the[- ]art|best[- ]in[- ]class|world[- ]class|ever[- ](?:evolving|changing|growing|expanding)|fast[- ]paced|deep dive|dive (?:in|into|deeper)|paradigm shift|double[- ]edged sword|treasure trove|rich tapestry|bustling|nestled|whether you(?:'re|’re| are) an? [^.?!\n]{3,60} or|paves? the way|paving the way|sets? the stage|leav(?:e|es|ing) a lasting|stay(?:ing)? ahead of the curve|move the needle|at its core|harness(?:es|ing)? the (?:power|potential)|the power of|one[- ]stop[- ]shop|tailored to (?:your|their|meet) (?:unique |specific )?needs|peace of mind|a wide (?:range|array|variety) of|a myriad of|a plethora of)\b/gi] },
  { id: 'stock', name: 'Stock AI words', fix: 'Use the plain word, unless it is a real technical term here (a leverage ratio, robust standard errors).', re: [
    /\b(delv(?:e|es|ed|ing)|tapestry|pivotal|leverag(?:e|es|ed|ing)|seamless(?:ly)?|robust(?:ly|ness)?|foster(?:s|ed|ing)?|underscor(?:e|es|ed|ing)|showcas(?:e|es|ed|ing)|elevat(?:e|es|ing)|empower(?:s|ed|ing|ment)?|streamlin(?:e|es|ed|ing)|landscape|realm|intricate|intricacies|vibrant|multifaceted|nuanced?|holistic(?:ally)?|transformative|comprehensive(?:ly)?|crucial(?:ly)?|enhanc(?:e|es|ed|ing|ement|ements)|profound(?:ly)?|resonat(?:e|es|ed|ing)|embark(?:s|ed|ing)?|unwavering|meticulous(?:ly)?|synerg(?:y|ies|istic)|compelling|innovative|unparalleled|actionable|curated|bespoke|supercharg(?:e|es|ed|ing)|spearhead(?:s|ed|ing)?|garner(?:s|ed|ing)?|bolster(?:s|ed|ing)?|invaluable|commendable|noteworthy|facilitat(?:e|es|ed|ing)|utili[sz](?:e|es|ed|ing|ation)|optimi[sz](?:e|es|ed|ing)|groundbreaking|revolutioni[sz](?:e|es|ed|ing)|effortless(?:ly)?|navigat(?:e|es|ed|ing) (?:the|this|these|complex|today))\b/gi] },
  { id: 'contrast', name: '"Not X, but Y" constructions', fix: 'Say Y. Mention X only if someone really believes it.', re: [
    /\bnot (?:just|only|merely|simply)\b[^.?!\n]{1,90}?\b(?:but|it(?:'s|’s| is))\b/gi,
    /\b(?:isn|aren|wasn|don|doesn)['’]t (?:just|only|merely|simply|about)\b[^.?!\n]{1,90}[,.;—–-]+\s*(?:it|they|we|this)(?:['’]s|['’]re| is| are)?\b/gi,
    /\b(?:it|this|that)(?:['’]s| is) not (?:a|an|the|about)?\b[^.?!\n]{1,70}[,.;—–]\s*(?:it|this|that)(?:['’]s| is)\b/gi,
    /\bno [\w -]{2,25}[.,] no [\w -]{2,25}[.,] (?:just|only)\b/gi, /\bmore than (?:just|merely|simply) an?\b/gi] },
  { id: 'tail', name: 'Trailing -ing phrases', fix: 'Cut it, or make it a sentence with a fact in it.', re: [
    new RegExp(`,\\s+(?:(?:thus|thereby|ultimately|further|effectively|and|while)\\s+)?(?:\\w+ly\\s+)?(?!(?:${NOT_TAIL})\\b)[a-z]{3,}ing\\b(?=\\s+(?:the|a|an|that|your|our|their|its|it|you|them|us|both|every|all|each|any|no|more|new|better|greater|long|stronger|clear|[a-z]+))[^.?!;\\n]{0,80}`, 'g')] },
  { id: 'triad', name: 'Groups of three', fix: 'Keep the items that matter. Two or four is fine, and so is one.', re: [
    /\b[\p{Ll}\p{N}'’-]+(?: [\p{L}\p{N}'’-]+){0,3}, [\p{Ll}\p{N}'’-]+(?: [\p{L}\p{N}'’-]+){0,3},? (?:and|or|&) [\p{L}\p{N}'’-]+(?= ?[.,;:!?)]| [\p{L}])/gu] },
  { id: 'puffed', name: 'Puffed-up "is" and "has"', fix: 'is, has, does.', re: [
    /\b(serv(?:es|ed|ing) as|stands? as|act(?:s|ed|ing) as an?|function(?:s|ed) as|represent(?:s|ed) an?|boast(?:s|ed|ing)?|features? an? (?:array|range|variety)|marks? an? (?:\w+ )?(?:shift|milestone|turning point|step))\b/gi] },
  { id: 'vague', name: 'Unnamed authority', fix: 'Name the source, or take the claim out and list it for the user.', re: [
    /\b((?:experts|analysts|critics|observers|scholars|researchers|many|some) (?:say|argue|believe|agree|suggest|note|consider)|(?:studies|research|reports?|surveys?|data|evidence) (?:show|shows|suggest|suggests|indicate|indicates|reveal|reveals|consistently)|industry (?:reports|experts|leaders|analysts|best practices)|it is (?:widely|generally) (?:believed|accepted|known|regarded))\b/gi] },
  { id: 'padding', name: 'Padding', fix: 'Use the short form: "to", "because", "about", or nothing.', re: [
    /\b(it(?:['’]s| is) (?:important|worth|essential|crucial|vital) (?:to note|noting|to remember|mentioning|to understand|to recogni[sz]e)(?: that)?|in order to|due to the fact that|the fact that|with regards? to|for the purposes? of|on a (?:daily|regular|monthly|weekly) basis|a significant (?:number|amount|portion) of|has the (?:ability|capacity) to|is designed to|are designed to|aims? to (?:provide|deliver|ensure|create)|serves? to|a key (?:aspect|component|element|factor))\b/gi] },
  { id: 'signpost', name: 'Signpost openers', fix: 'Delete the opener. Good order makes it unnecessary.', re: [
    /(?:^|(?<=[.!?]["”’)]?\s))(Moreover|Furthermore|Additionally|In addition|In conclusion|In summary|To summari[sz]e|In essence|Ultimately|Overall|Importantly|Notably|Consequently|As such|By (?:leveraging|implementing|adopting|embracing|combining|focusing|prioriti[sz]ing|understanding|incorporating|integrating|harnessing|following)|That being said|With that in mind),?(?=\s)/gm] },
  { id: 'hook', name: 'Staged hooks', fix: 'State the point without the set-up.', re: [
    /\b(here(?:['’]s| is) (?:the thing|the kicker|the truth|the deal|why (?:that|this|it) matters|what (?:most|nobody|no one))|let that sink in|the best part\?|the (?:result|catch|takeaway|solution|answer|problem|reality|truth|bottom line)\?|(?:sound|sounds) familiar\?|imagine (?:a|an|this|if|walking|having)|let['’]s (?:face it|be honest|be real|dive|explore|break it down|unpack)|plot twist|spoiler(?: alert)?:|ready to (?:transform|take|unlock|elevate|get started|boost)|say goodbye to|gone are the days)/gi] },
];

// Lines a client may not need: what the draft says about its own data, method and doubts. They come from editing practice and are
// not measured against human writing, so they stay out of the rate and are only prompts.
export const CUTS = [
  { id: 'caveat', name: 'Caveats and gaps in the data', fix: 'Cut it, unless it changes how the client should read a result or spend money. Then say it once, where it matters.', re: [
    /\b(?:(?:not|never) (?:yet |been |fully )*(?:known|verified|supplied|provided|confirmed|proven|available|established|identified|measured|guaranteed)|unavailable|unverified|unconfirmed|(?:quality|cause|reason) unknown|(?:does|do|did|can)(?: not|n['’]t|not) (?:\w+ )?(?:prove|establish|identify|be verified|be confirmed)|(?:is|are) (?:not|no) evidence|no guaranteed|(?:still )?to be confirmed|still needs? [^.\n]{0,50}(?:verification|confirmation)|no [^.\n]{3,60} was identified|only [^.\n]{3,40} (?:is|are) known)\b/gi] },
  { id: 'method', name: 'Notes about how the work was done', fix: 'Cut file names, notes on your own exports, reconciliations and internal checks. Keep a published source the client may want to open.', re: [
    /[\w()][\w()-]*(?: \(\d+\))?\.(?:csv|xlsx?|tsv|json)\b/gi, /^sources?:[^\n]*\b(?:exports?|screenshots?|discussion|breakdown|support response)\b/gim,
    /\b(?:(?:provided|supplied|current|daily|ad-level) exports?|as supplied|(?:never|do not|cannot be) (?:sum|summed|aggregate|add|added)\b|not additive|reconcil\w+|variances? between|does not affect (?:the )?decisions?|change log|pages reviewed|(?:is|as) a part(?:ial)? day|(?:is|\d{4}|\w+) partial(?= ?[.|;(]|$))/gi] },
  { id: 'branch', name: 'Conditions and fallback plans', fix: 'Say what will happen. Keep a condition only if the client has to act on it.', re: [
    /\b(?:only (?:if|when|once|after)\b|if (?:it is |they are |still )?(?:eligible|viable|permitted|allowed|possible|available)\b|subject to\b|where available\b|otherwise\b)/gi] },
];

const NOMINAL = /\b\p{L}{3,}(?:tion|tions|ment|ments|ness|ity|ities|ance|ence)\b/giu;
const US = { organiz: 'organis', realiz: 'realis', recogniz: 'recognis', optimiz: 'optimis', utiliz: 'utilis (or "use")', prioritiz: 'prioritis', customiz: 'customis', analyz: 'analys', specializ: 'specialis', summariz: 'summaris', minimiz: 'minimis', maximiz: 'maximis', standardiz: 'standardis', modernize: 'modernise', emphasiz: 'emphasis', monetiz: 'monetis', digitiz: 'digitis', personaliz: 'personalis', categoriz: 'categoris', finaliz: 'finalis', color: 'colour', favor: 'favour', behavior: 'behaviour', labor: 'labour', honor: 'honour', neighbor: 'neighbour', center: 'centre', fiber: 'fibre', theater: 'theatre', defense: 'defence', offense: 'offence', catalog: 'catalogue', gray: 'grey', cozy: 'cosy', cozier: 'cosier', fulfill: 'fulfil', enroll: 'enrol', skillful: 'skilful', traveling: 'travelling', traveler: 'traveller', modeling: 'modelling', labeled: 'labelled', labeling: 'labelling', canceled: 'cancelled', canceling: 'cancelling', counselor: 'counsellor', jewelry: 'jewellery', aluminum: 'aluminium' };
const US_RE = new RegExp(`(?<![#@/.\\w])(?:${Object.keys(US).map((k) => (/(z|or)$/.test(k) || k === 'modernize' ? `${k}\\p{Ll}*` : `${k}s?`)).join('|')})\\b`, 'giu');
const US_OK = /^(laborator|laborious|honorar|coloratur|colorado|analyzer$)/i;

export const findCuts = (text) => findTells(text, CUTS);
export function findTells(text, families = FAMILIES) {
  const out = [];
  for (const f of families) for (const re of f.re) {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) out.push({ family: f.id, at: m.index, match: m[0].trim(), sentence: sentenceAt(text, m.index) });
  }
  return out.sort((a, b) => a.at - b.at);
}
export const usSpellings = (text) => [...text.matchAll(US_RE)].map((m) => m[0]).filter((w) => !US_OK.test(w));
export const suggestUk = (w) => { const k = Object.keys(US).find((x) => w.toLowerCase().startsWith(x)); return k ? US[k] : ''; };

export function sentenceAt(text, at) {
  const before = text.slice(0, at).search(/[^.!?\n]*$/);
  const rest = text.slice(at).search(/[.!?](?:\s|$)|\n/);
  return text.slice(before, rest < 0 ? undefined : at + rest + 1).trim();
}

const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
export function rhythm(text) {
  const w = words(text), l = sentences(text).map((s) => words(s).length), m = mean(l);
  return {
    words: w.length, sentences: l.length, average: m,
    variation: l.length ? Math.sqrt(mean(l.map((x) => (x - m) ** 2))) / m : 0,
    middle: l.length ? l.filter((x) => x >= 12 && x <= 28).length / l.length : 0,
    short: l.length ? l.filter((x) => x <= 7).length / l.length : 0,
    letters: mean(w.map((x) => x.length)), nouns: w.length ? 1000 * (text.match(NOMINAL) || []).length / w.length : 0,
  };
}

const SMALL = /^(a|an|and|as|at|but|by|for|from|in|into|nor|of|on|or|our|the|to|vs|via|with|your)$/i;
export function isTitleCase(h) {
  const w = (h.replace(/^[\d.\s)]+/, '').match(/[\p{L}][\p{L}'’-]*/gu) || []).slice(1).filter((x) => !SMALL.test(x) && !/^\p{Lu}{2,}s?$/u.test(x));
  return w.length >= 2 && w.filter((x) => /^\p{Lu}/u.test(x)).length / w.length >= 0.75;
}
export const EMOJI = /\p{Extended_Pictographic}/gu;
