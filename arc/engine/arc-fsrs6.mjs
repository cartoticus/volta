/**
 * ARC v4.4.0: normative default scheduler, FSRS-6 (spec §10.2).
 *
 * PURE LIBRARY. No side effects on import, no clock reads inside schedule().
 *
 * The block between the two SLICE markers is the FSRS-6 code from AEGIS v1.8.2's
 * index.html, moved here verbatim. VOLTA's js/fsrs6.mjs holds the same maths.
 * It is checked against conformance/fsrs6-oracle.json, which py-fsrs 6.3.2
 * generated. Below the block is the §10.1 ISpaceManager binding, new in this repo.
 */
export const SPEC_VERSION = '4.4.0';

/* SLICE-BEGIN */
const FSRS_W=[0.212,1.2931,2.3065,8.2956,6.4133,0.8334,3.0194,0.001,
  1.8722,0.1666,0.796,1.4835,0.0614,0.2629,1.6483,0.6014,
  1.8729,0.5425,0.0912,0.0658,0.1542];
const FSRS_DECAY=-FSRS_W[20];
const FSRS_FACTOR=Math.pow(0.9,1/FSRS_DECAY)-1;
const FSRS_RETENTION=0.9;        // target recall probability
const FSRS_MAX_INTERVAL=36500;   // days
const S_MIN=0.001,D_MIN=1,D_MAX=10,S0_MAX=100;
const clampS=s=>Math.max(s,S_MIN);
const clampD=d=>Math.min(Math.max(d,D_MIN),D_MAX);

/* Python's round() is half-to-even, JS's Math.round is half-up. Using the
   wrong one diverges by a full day at every exact .5 boundary. */
function roundHalfToEven(x){
  const f=Math.floor(x),diff=x-f;
  if(diff>0.5)return f+1;
  if(diff<0.5)return f;
  return f%2===0?f:f+1;
}
/* R(t,S) = (1 + FACTOR·t/S)^DECAY — the forgetting curve. */
function fsrsRetrievability(elapsedDays,stability){
  if(!(stability>0))return 0;
  const t=Math.max(0,elapsedDays);
  return Math.pow(1+(FSRS_FACTOR*t)/stability,FSRS_DECAY);
}
/* S₀(G) = w[G−1] */
function fsrsInitialStability(g){return clampS(Math.min(FSRS_W[g-1],S0_MAX));}
/* D₀(G) = w4 − e^(w5·(G−1)) + 1 */
function fsrsInitialDifficulty(g,clamp){
  const d=FSRS_W[4]-Math.exp(FSRS_W[5]*(g-1))+1;
  return clamp===false?d:clampD(d);
}
/* Linear damping + mean reversion toward D₀(Easy). */
function fsrsNextDifficulty(difficulty,g){
  const deltaD=-(FSRS_W[6]*(g-3));
  const damped=difficulty+((10-difficulty)*deltaD)/9;
  const target=fsrsInitialDifficulty(4,false);
  return clampD(FSRS_W[7]*target+(1-FSRS_W[7])*damped);
}
/* Successful recall: S·(1 + e^w8·(11−D)·S^−w9·(e^((1−R)·w10)−1)·hard·easy) */
function fsrsNextRecallStability(difficulty,stability,retrievability,g){
  const hard=g===2?FSRS_W[15]:1, easy=g===4?FSRS_W[16]:1;
  return stability*(1+Math.exp(FSRS_W[8])*(11-difficulty)*Math.pow(stability,-FSRS_W[9])
    *(Math.exp((1-retrievability)*FSRS_W[10])-1)*hard*easy);
}
/* Lapse: min(long-term form, short-term ceiling). This is the path the old
   ladder had no equivalent for — it is why "Again" now shortens. */
function fsrsNextForgetStability(difficulty,stability,retrievability){
  const longTerm=FSRS_W[11]*Math.pow(difficulty,-FSRS_W[12])
    *(Math.pow(stability+1,FSRS_W[13])-1)*Math.exp((1-retrievability)*FSRS_W[14]);
  const shortTerm=stability/Math.exp(FSRS_W[17]*FSRS_W[18]);
  return Math.min(longTerm,shortTerm);
}
/* Same-day repeat: S·max(1, e^(w17·(G−3+w18))·S^−w19) for non-Again grades. */
function fsrsShortTermStability(stability,g){
  let inc=Math.exp(FSRS_W[17]*(g-3+FSRS_W[18]))*Math.pow(stability,-FSRS_W[19]);
  if(g!==1)inc=Math.max(inc,1);
  return clampS(stability*inc);
}
/* interval = (S/FACTOR)·(DR^(1/DECAY) − 1), banker's-rounded, ≥1 day. */
function fsrsNextInterval(stability,retention){
  const dr=retention||FSRS_RETENTION;
  const raw=(stability/FSRS_FACTOR)*(Math.pow(dr,1/FSRS_DECAY)-1);
  return Math.min(Math.max(roundHalfToEven(raw),1),FSRS_MAX_INTERVAL);
}

/* ---- adapter: the only two functions the rest of AEGIS calls ---- */
/* A brand-new card. Stability/difficulty stay null until the first grade —
   FSRS derives them from how that first review actually went. */
function fsrsNew(now){
  now=now||new Date();
  return {stability:null,difficulty:null,due:now.toISOString(),
    state:'new',reps:0,lapses:0,last_review:null};
}
/* Grade a card. g: 1 Again · 2 Hard · 3 Good · 4 Easy. Mutates and returns c. */
function fsrsReview(c,g,now){
  now=now||new Date();
  g=Math.min(4,Math.max(1,Math.round(g)||3));
  const isNew=!(c.stability>0);
  let stability,difficulty;
  if(isNew){
    stability=fsrsInitialStability(g);
    difficulty=fsrsInitialDifficulty(g);
  }else{
    const last=c.last_review?Date.parse(c.last_review):now.getTime();
    const elapsed=Math.max(0,Math.floor((now.getTime()-last)/864e5));
    const r=fsrsRetrievability(elapsed,c.stability);
    // difficulty and stability both read the PRE-review difficulty
    difficulty=fsrsNextDifficulty(c.difficulty,g);
    stability=clampS(elapsed<1
      ? fsrsShortTermStability(c.stability,g)
      : (g===1 ? fsrsNextForgetStability(c.difficulty,c.stability,r)
               : fsrsNextRecallStability(c.difficulty,c.stability,r,g)));
    if(g===1)c.lapses=(c.lapses||0)+1;
  }
  const interval=fsrsNextInterval(stability);
  c.stability=stability;
  c.difficulty=difficulty;
  c.reps=(c.reps||0)+1;
  c.lapses=c.lapses||0;
  c.state=g===1?'relearning':'review';
  c.last_review=now.toISOString();
  c.due=new Date(now.getTime()+interval*864e5).toISOString();
  return c;
}
/* SLICE-END */

/** §10.2 grade mapping: continuous q to the FSRS grade. Fixed, so two engines schedule identically. */
function ratingForQ(q){
  if(typeof q!=='number'||!(q>=0&&q<=5))throw new RangeError(`q must be a number from 0 to 5, got ${q}`);
  return q<3?1:q<4?2:q<4.5?3:4;
}

const DAY_MS=864e5;
/** Which scheduler and which weights produced a record (§10.2, log field `scheduler_version`). */
const SCHEDULER_VERSION='fsrs-6/py-fsrs-6.3.2-defaults';

/**
 * §10.1 ISpaceManager. schedule() is pure: it never mutates `item`, applies no fuzz (D15)
 * and never reads the system clock.
 *
 * The review time comes from `latest.timestamp_utc` (§10.1). A missing or unreadable time throws,
 * because guessing "now" would make the result non-deterministic.
 */
const fsrs6={
  scheduler_version:SCHEDULER_VERSION,
  schedule(item,latest){
    const rating=ratingForQ(latest.computed_q);
    const at=Date.parse(latest.timestamp_utc);
    if(Number.isNaN(at))throw new TypeError('schedule() needs latest.timestamp_utc, the time of the review');
    const known=item.stability>0;
    let retrievability=0;
    if(known){
      const last=Date.parse(item.last_reviewed_utc);
      if(Number.isNaN(last))throw new TypeError('an item with a stability needs last_reviewed_utc');
      if(!(item.difficulty>=D_MIN&&item.difficulty<=D_MAX))throw new RangeError('an item with a stability needs a difficulty from 1 to 10');
      if(at<last)throw new RangeError('the review is dated before the previous one');
      retrievability=fsrsRetrievability(Math.floor((at-last)/DAY_MS),item.stability);
    }
    const card=fsrsReview({stability:known?item.stability:null,difficulty:known?item.difficulty:null,
      last_review:known?item.last_reviewed_utc:null,reps:0,lapses:0},rating,new Date(at));
    return {interval_days:fsrsNextInterval(card.stability),stability:card.stability,difficulty:card.difficulty,
      due_date:card.due.slice(0,10),rating,retrievability,scheduler_version:SCHEDULER_VERSION};
  },
};

export {FSRS_W,FSRS_DECAY,FSRS_FACTOR,roundHalfToEven,fsrsRetrievability,fsrsInitialStability,
  fsrsInitialDifficulty,fsrsNextDifficulty,fsrsNextRecallStability,fsrsNextForgetStability,
  fsrsShortTermStability,fsrsNextInterval,fsrsNew,fsrsReview,ratingForQ,fsrs6,SCHEDULER_VERSION};
