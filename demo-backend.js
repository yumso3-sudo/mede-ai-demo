(() => {
  'use strict';

  const scriptEl = document.currentScript;
  const BASE_URL = scriptEl ? new URL('./', scriptEl.src).href : new URL('./', location.href).href;
  const origFetch = window.fetch.bind(window);

  const LS_LAYOUT = 'mede.demo.layout.v1';
  const LS_ALERTS = 'mede.demo.alerts.v1';
  const LS_PLACE = 'mede.demo.activePlace.v1';
  const LS_MODEL = 'mede.demo.activeModel.v1';
  const LS_TRAIN = 'mede.demo.train.v1';

  const MODEL_META = {
    floorplan: {
      id: 'floorplan',
      label: '평면도 51종 YOLO26s V2 (mAP50 41.8%)',
      shortLabel: '평면도 전체 51종 YOLO26s',
      meta: {
        classes: [
          '딸기','토마토','대추방울토마토','만감류','감귤','배','생블루베리','체리','사과','대봉시',
          '단감','아보카도','골드키위','키위','바나나','참송이','시금치','버섯','가시오이','백오이',
          '새송이','표고버섯','브로콜리','연근','파프리카','가지','봄동','배추','알배기','대파',
          '감자','당근','우엉','비트','단호박','고구마','양파','무','샤인머스캣','애호박',
          '양배추','샐러드','곶감','콜라비','레몬','자몽','라임','메로골드자몽','오렌지','망고','파인애플'
        ],
        metrics: { mAP50: 0.418, mAP50_95: 0.339, precision: 0.713, recall: 0.348 },
        trainedAt: '2027-01-02 18:10',
      },
    },
    custom: {
      id: 'custom',
      label: '커스텀 YOLO26s · mede-produce-03 (7종)',
      shortLabel: '커스텀 YOLO (7종)',
      meta: {
        classes: ['알배기', '콜라비', '레몬', '자몽', '라임', '망포장 과일', '메로골드자몽'],
        metrics: { 'metrics/mAP50(B)': 0.914 },
        trainedAt: '2026-12-30 16:40',
      },
    },
    yoloe: {
      id: 'yoloe',
      label: 'YOLOE-26s-seg + MobileCLIP2-B (오픈어휘)',
      shortLabel: 'YOLOE 기본',
      meta: null,
    },
  };

  function imgUrl(rel) {
    return new URL('twin/img/' + rel, BASE_URL).href;
  }

  function nowKstTime(date = new Date()) {
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(date);
  }

  function jsonResp(obj, status = 200, extraHeaders = {}) {
    return new Response(JSON.stringify(obj), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8', ...extraHeaders },
    });
  }

  // Generate neat realistic bounding boxes inside regions of the photo
  function makeGridBoxes(regions, imgW, imgH) {
    const items = [];
    for (const r of regions) {
      const { kind, x1, y1, x2, y2, cols, rows, count } = r;
      const total = count ?? cols * rows;
      const cw = (x2 - x1) / cols;
      const ch = (y2 - y1) / rows;
      for (let i = 0; i < total; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        if (row >= rows) break;
        const bx1 = Math.round((x1 + col * cw + cw * 0.1) * imgW);
        const by1 = Math.round((y1 + row * ch + ch * 0.1) * imgH);
        const bx2 = Math.round((x1 + (col + 1) * cw - cw * 0.1) * imgW);
        const by2 = Math.round((y1 + (row + 1) * ch - ch * 0.1) * imgH);
        items.push({ kind, box: [bx1, by1, bx2, by2], conf: 0.84 + ((i * 7) % 13) / 100 });
      }
    }
    return items;
  }

  // Time-series snapshots for B2-2 (actual store photos p5 -> p4 -> p3 -> p2 -> p0 -> p1)
  const B2_FRAMES = [
    {
      img: 'p5.jpg', w: 1744, h: 1224,
      byClass: { '알배기': 15, '콜라비': 28, '배추': 8, '흙대파': 10 },
      byClassPct: { '알배기': 83, '콜라비': 88, '배추': 62, '흙대파': 83 },
      byClassCapacity: { '알배기': 18, '콜라비': 32, '배추': 13, '흙대파': 12 },
      remainingPct: 83,
      regions: [
        { kind: '알배기', x1: 0.03, y1: 0.06, x2: 0.56, y2: 0.92, cols: 5, rows: 3, count: 15 },
        { kind: '콜라비', x1: 0.60, y1: 0.05, x2: 0.96, y2: 0.92, cols: 4, rows: 7, count: 28 },
      ],
    },
    {
      img: 'p4.jpg', w: 1808, h: 1232,
      byClass: { '알배기': 13, '콜라비': 26, '배추': 7, '흙대파': 9 },
      byClassPct: { '알배기': 72, '콜라비': 81, '배추': 54, '흙대파': 75 },
      byClassCapacity: { '알배기': 18, '콜라비': 32, '배추': 13, '흙대파': 12 },
      remainingPct: 72,
      regions: [
        { kind: '알배기', x1: 0.02, y1: 0.08, x2: 0.54, y2: 0.92, cols: 4, rows: 4, count: 13 },
        { kind: '콜라비', x1: 0.58, y1: 0.06, x2: 0.95, y2: 0.90, cols: 4, rows: 7, count: 26 },
      ],
    },
    {
      img: 'p2.jpg', w: 1712, h: 1184,
      byClass: { '알배기': 10, '콜라비': 25, '배추': 6, '흙대파': 8 },
      byClassPct: { '알배기': 56, '콜라비': 78, '배추': 46, '흙대파': 67 },
      byClassCapacity: { '알배기': 18, '콜라비': 32, '배추': 13, '흙대파': 12 },
      remainingPct: 56,
      regions: [
        { kind: '알배기', x1: 0.03, y1: 0.08, x2: 0.58, y2: 0.88, cols: 4, rows: 3, count: 10 },
        { kind: '콜라비', x1: 0.61, y1: 0.07, x2: 0.96, y2: 0.90, cols: 4, rows: 7, count: 25 },
      ],
    },
    {
      img: 'p0.jpg', w: 1728, h: 1104,
      byClass: { '알배기': 8, '콜라비': 24, '배추': 5, '흙대파': 6 },
      byClassPct: { '알배기': 44, '콜라비': 75, '배추': 38, '흙대파': 50 },
      byClassCapacity: { '알배기': 18, '콜라비': 32, '배추': 13, '흙대파': 12 },
      remainingPct: 44,
      regions: [
        { kind: '알배기', x1: 0.18, y1: 0.10, x2: 0.58, y2: 0.82, cols: 3, rows: 3, count: 8 },
        { kind: '콜라비', x1: 0.60, y1: 0.06, x2: 0.96, y2: 0.90, cols: 4, rows: 6, count: 24 },
      ],
    },
    {
      img: 'p1.jpg', w: 1728, h: 1152,
      byClass: { '알배기': 5, '콜라비': 22, '배추': 3, '흙대파': 4 },
      byClassPct: { '알배기': 28, '콜라비': 69, '배추': 23, '흙대파': 33 },
      byClassCapacity: { '알배기': 18, '콜라비': 32, '배추': 13, '흙대파': 12 },
      remainingPct: 28,
      regions: [
        { kind: '알배기', x1: 0.04, y1: 0.12, x2: 0.56, y2: 0.90, cols: 3, rows: 2, count: 5 },
        { kind: '콜라비', x1: 0.60, y1: 0.06, x2: 0.95, y2: 0.88, cols: 4, rows: 6, count: 22 },
      ],
    },
  ];

  const ZONE_SEEDS = {
    'A1-1': {
      img: 'pack.jpg', w: 766, h: 1260,
      byClass: { '딸기 팩': 16, '토마토 팩': 14, '만감류': 5 },
      byClassPct: { '딸기 팩': 84, '토마토 팩': 58, '만감류': 24 },
      byClassCapacity: { '딸기 팩': 19, '토마토 팩': 24, '만감류': 21 },
      regions: [
        { kind: '토마토 팩', x1: 0.05, y1: 0.06, x2: 0.92, y2: 0.43, cols: 5, rows: 3, count: 14 },
        { kind: '딸기 팩', x1: 0.04, y1: 0.46, x2: 0.93, y2: 0.94, cols: 4, rows: 4, count: 16 },
      ],
    },
    'A1-2': {
      img: 'pack.jpg', w: 766, h: 1260,
      byClass: { '방울토마토 팩': 17, '배': 9, '감귤': 15 },
      byClassPct: { '방울토마토 팩': 74, '배': 45, '감귤': 68 },
      byClassCapacity: { '방울토마토 팩': 23, '배': 20, '감귤': 22 },
      regions: [
        { kind: '방울토마토 팩', x1: 0.04, y1: 0.46, x2: 0.94, y2: 0.95, cols: 5, rows: 4, count: 17 },
      ],
    },
    'A2-1': {
      img: 'fruit0.jpg', w: 1260, h: 844,
      byClass: { '사과': 20, '블루베리': 13, '체리': 7, '수입과일': 14 },
      byClassPct: { '사과': 91, '블루베리': 72, '체리': 38, '수입과일': 64 },
      byClassCapacity: { '사과': 22, '블루베리': 18, '체리': 18, '수입과일': 22 },
      regions: [
        { kind: '사과', x1: 0.14, y1: 0.17, x2: 0.31, y2: 0.42, cols: 4, rows: 3, count: 12 },
        { kind: '수입과일', x1: 0.35, y1: 0.18, x2: 0.50, y2: 0.43, cols: 4, rows: 4, count: 14 },
        { kind: '사과', x1: 0.72, y1: 0.54, x2: 0.90, y2: 0.86, cols: 3, rows: 3, count: 8 },
      ],
    },
    'A2-2': {
      img: 'fruit1.jpg', w: 1260, h: 874,
      byClass: { '대봉시': 8, '단감': 19, '아보카도': 4, '레몬': 16, '자몽': 7 },
      byClassPct: { '대봉시': 36, '단감': 79, '아보카도': 22, '레몬': 80, '자몽': 70 },
      byClassCapacity: { '대봉시': 22, '단감': 24, '아보카도': 18, '레몬': 20, '자몽': 10 },
      regions: [
        { kind: '레몬', x1: 0.11, y1: 0.54, x2: 0.28, y2: 0.84, cols: 4, rows: 4, count: 14 },
        { kind: '단감', x1: 0.32, y1: 0.54, x2: 0.50, y2: 0.85, cols: 3, rows: 3, count: 8 },
        { kind: '자몽', x1: 0.74, y1: 0.56, x2: 0.91, y2: 0.86, cols: 3, rows: 3, count: 7 },
      ],
    },
    'A3-1': {
      img: 'fruit0.jpg', w: 1260, h: 844,
      byClass: { '골드키위': 18, '키위': 15, '바나나': 11 },
      byClassPct: { '골드키위': 86, '키위': 75, '바나나': 52 },
      byClassCapacity: { '골드키위': 21, '키위': 20, '바나나': 21 },
      regions: [
        { kind: '골드키위', x1: 0.13, y1: 0.17, x2: 0.31, y2: 0.43, cols: 4, rows: 4, count: 14 },
        { kind: '키위', x1: 0.35, y1: 0.19, x2: 0.50, y2: 0.44, cols: 4, rows: 4, count: 15 },
      ],
    },
    'A3-2': {
      img: 'fruit1.jpg', w: 1260, h: 874,
      byClass: { '수입과일': 12, '키위': 15, '바나나': 7 },
      byClassPct: { '수입과일': 63, '키위': 75, '바나나': 34 },
      byClassCapacity: { '수입과일': 19, '키위': 20, '바나나': 20 },
      regions: [
        { kind: '수입과일', x1: 0.53, y1: 0.52, x2: 0.71, y2: 0.86, cols: 3, rows: 4, count: 12 },
        { kind: '바나나', x1: 0.32, y1: 0.54, x2: 0.50, y2: 0.84, cols: 3, rows: 3, count: 7 },
      ],
    },
    'B1-1': {
      img: 'p3.jpg', w: 1776, h: 1224,
      byClass: { '참송이': 15, '시금치': 10, '버섯': 14 },
      byClassPct: { '참송이': 88, '시금치': 62, '버섯': 74 },
      byClassCapacity: { '참송이': 17, '시금치': 16, '버섯': 19 },
      regions: [
        { kind: '참송이', x1: 0.05, y1: 0.12, x2: 0.52, y2: 0.86, cols: 5, rows: 3, count: 15 },
      ],
    },
    'B1-2': {
      img: 'p4.jpg', w: 1808, h: 1232,
      byClass: { '가시오이': 8, '백오이': 12, '새송이': 15, '표고버섯': 11 },
      byClassPct: { '가시오이': 42, '백오이': 66, '새송이': 79, '표고버섯': 54 },
      byClassCapacity: { '가시오이': 19, '백오이': 18, '새송이': 19, '표고버섯': 20 },
      regions: [
        { kind: '새송이', x1: 0.05, y1: 0.12, x2: 0.52, y2: 0.86, cols: 5, rows: 3, count: 15 },
      ],
    },
    'B2-1': {
      img: 'p2.jpg', w: 1712, h: 1184,
      byClass: { '브로콜리': 6, '토마토': 11, '파프리카': 3, '가지': 13 },
      byClassPct: { '브로콜리': 38, '토마토': 64, '파프리카': 18, '가지': 72 },
      byClassCapacity: { '브로콜리': 16, '토마토': 17, '파프리카': 17, '가지': 18 },
      regions: [
        { kind: '브로콜리', x1: 0.06, y1: 0.12, x2: 0.34, y2: 0.82, cols: 2, rows: 3, count: 6 },
        { kind: '가지', x1: 0.62, y1: 0.12, x2: 0.92, y2: 0.86, cols: 3, rows: 4, count: 12 },
      ],
    },
    'B2-2': null, // powered by B2_FRAMES
    'B3-1': {
      img: 'p3.jpg', w: 1776, h: 1224,
      byClass: { '감자': 16, '당근': 13 },
      byClassPct: { '감자': 84, '당근': 69 },
      byClassCapacity: { '감자': 19, '당근': 19 },
      regions: [
        { kind: '감자', x1: 0.05, y1: 0.14, x2: 0.52, y2: 0.88, cols: 4, rows: 4, count: 16 },
        { kind: '당근', x1: 0.60, y1: 0.12, x2: 0.94, y2: 0.86, cols: 3, rows: 4, count: 12 },
      ],
    },
    'B3-2': {
      img: 'p4.jpg', w: 1808, h: 1232,
      byClass: { '고구마': 5, '양파': 18, '무': 11 },
      byClassPct: { '고구마': 26, '양파': 90, '무': 55 },
      byClassCapacity: { '고구마': 19, '양파': 20, '무': 20 },
      regions: [
        { kind: '고구마', x1: 0.06, y1: 0.15, x2: 0.38, y2: 0.80, cols: 2, rows: 3, count: 5 },
        { kind: '양파', x1: 0.60, y1: 0.10, x2: 0.94, y2: 0.88, cols: 4, rows: 5, count: 18 },
      ],
    },
    'P01-1': {
      img: 'fruit0.jpg', w: 1260, h: 844,
      byClass: { '감귤': 17 },
      byClassPct: { '감귤': 77 },
      byClassCapacity: { '감귤': 22 },
      regions: [
        { kind: '감귤', x1: 0.12, y1: 0.50, x2: 0.88, y2: 0.86, cols: 6, rows: 3, count: 17 },
      ],
    },
    'P04-1': {
      img: 'fruit1.jpg', w: 1260, h: 874,
      byClass: { '사과': 21 },
      byClassPct: { '사과': 88 },
      byClassCapacity: { '사과': 24 },
      regions: [
        { kind: '사과', x1: 0.13, y1: 0.20, x2: 0.88, y2: 0.84, cols: 7, rows: 3, count: 21 },
      ],
    },
    'P06-1': {
      img: 'fruit0.jpg', w: 1260, h: 844,
      byClass: { '감귤': 14, '샤인머스캣': 5 },
      byClassPct: { '감귤': 61, '샤인머스캣': 28 },
      byClassCapacity: { '감귤': 23, '샤인머스캣': 18 },
      regions: [
        { kind: '감귤', x1: 0.12, y1: 0.52, x2: 0.50, y2: 0.85, cols: 4, rows: 4, count: 14 },
        { kind: '샤인머스캣', x1: 0.72, y1: 0.20, x2: 0.88, y2: 0.44, cols: 2, rows: 3, count: 5 },
      ],
    },
    'P08-1': {
      img: 'p2.jpg', w: 1712, h: 1184,
      byClass: { '고구마': 15 },
      byClassPct: { '고구마': 68 },
      byClassCapacity: { '고구마': 22 },
      regions: [
        { kind: '고구마', x1: 0.60, y1: 0.10, x2: 0.94, y2: 0.88, cols: 3, rows: 5, count: 15 },
      ],
    },
    'P10-1': {
      img: 'p4.jpg', w: 1808, h: 1232,
      byClass: { '애호박': 14, '양배추': 15 },
      byClassPct: { '애호박': 64, '양배추': 83 },
      byClassCapacity: { '애호박': 22, '양배추': 18 },
      regions: [
        { kind: '양배추', x1: 0.04, y1: 0.12, x2: 0.50, y2: 0.88, cols: 4, rows: 4, count: 15 },
      ],
    },
  };

  const POSITIONS = Object.keys(ZONE_SEEDS);

  // ---- Persistent State ----
  function loadJson(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch {
      return fallback;
    }
  }
  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  }

  let layoutStore = loadJson(LS_LAYOUT, { revision: 1, data: { cells: {}, groups: {}, catalog: [] } });
  let productAlerts = loadJson(LS_ALERTS, {});
  let activePlace = loadJson(LS_PLACE, 'B2-2');
  if (!POSITIONS.includes(activePlace)) activePlace = 'B2-2';
  let activeModel = loadJson(LS_MODEL, 'floorplan');
  if (!MODEL_META[activeModel]) activeModel = 'floorplan';

  let privacyMode = ''; // '' or 'body'
  let b2FrameIdx = 0;
  let seq = 101;
  let lastCaptureAt = Date.now() - 8000;
  let nextAutoAt = Date.now() + 52000;
  const zoneOverrides = {};

  function buildZoneRecord(placeId) {
    if (placeId === 'B2-2') {
      const f = B2_FRAMES[b2FrameIdx % B2_FRAMES.length];
      const items = makeGridBoxes(f.regions, f.w, f.h);
      const count = Object.values(f.byClass).reduce((a, b) => a + b, 0);
      return {
        placeId,
        img: f.img,
        width: f.w,
        height: f.h,
        byClass: { ...f.byClass },
        byClassPct: { ...f.byClassPct },
        byClassCapacity: { ...f.byClassCapacity },
        classPeaks: { ...f.byClassCapacity },
        remainingPct: f.remainingPct,
        occupied: f.byClass['알배기'] || count,
        capacity: f.byClassCapacity['알배기'] || count,
        count,
        items,
      };
    }
    const base = ZONE_SEEDS[placeId] || ZONE_SEEDS['A1-1'];
    const ov = zoneOverrides[placeId];
    const byClass = ov ? { ...ov.byClass } : { ...base.byClass };
    const byClassPct = ov ? { ...ov.byClassPct } : { ...base.byClassPct };
    const byClassCapacity = { ...base.byClassCapacity };
    const pcts = Object.values(byClassPct);
    const remainingPct = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 70;
    const count = Object.values(byClass).reduce((a, b) => a + b, 0);
    const capSum = Object.values(byClassCapacity).reduce((a, b) => a + b, 0);
    return {
      placeId,
      img: base.img,
      width: base.w,
      height: base.h,
      byClass,
      byClassPct,
      byClassCapacity,
      classPeaks: { ...byClassCapacity },
      remainingPct,
      occupied: count,
      capacity: capSum || count,
      count,
      items: makeGridBoxes(base.regions, base.w, base.h),
    };
  }

  // ---- Archive History (powers archive-v2.js) ----
  const nowMs = Date.now();
  const historyRows = [
    {
      id: 1008, location: 'B2-2', timestamp: nowMs - 60_000, state: 'ok', source: 'auto',
      img: 'p5.jpg', width: 1744, height: 1224,
      byClass: { '알배기': 15, '콜라비': 28 }, count: 43,
      items: makeGridBoxes(B2_FRAMES[0].regions, 1744, 1224),
    },
    {
      id: 1007, location: 'B2-2', timestamp: nowMs - 4 * 60_000, state: 'ok', source: 'auto',
      img: 'p4.jpg', width: 1808, height: 1232,
      byClass: { '알배기': 13, '콜라비': 26 }, count: 39,
      items: makeGridBoxes(B2_FRAMES[1].regions, 1808, 1232),
    },
    {
      id: 1006, location: 'B2-2', timestamp: nowMs - 9 * 60_000, state: 'body', source: 'auto',
      img: null, width: 1728, height: 1152,
      byClass: { '알배기': 11, '콜라비': 25 }, count: 36,
      items: [],
    },
    {
      id: 1005, location: 'B2-2', timestamp: nowMs - 15 * 60_000, state: 'ok', source: 'auto',
      img: 'p1.jpg', width: 1728, height: 1152,
      byClass: { '알배기': 5, '콜라비': 22 }, count: 27,
      items: makeGridBoxes(B2_FRAMES[4].regions, 1728, 1152),
    },
    {
      id: 1004, location: 'A1-1', timestamp: nowMs - 22 * 60_000, state: 'ok', source: 'auto',
      img: 'pack.jpg', width: 766, height: 1260,
      byClass: { '딸기 팩': 16, '토마토 팩': 14 }, count: 30,
      items: makeGridBoxes(ZONE_SEEDS['A1-1'].regions, 766, 1260),
    },
    {
      id: 1003, location: 'A2-2', timestamp: nowMs - 34 * 60_000, state: 'ok', source: 'auto',
      img: 'fruit1.jpg', width: 1260, height: 874,
      byClass: { '레몬': 16, '단감': 19, '자몽': 7 }, count: 42,
      items: makeGridBoxes(ZONE_SEEDS['A2-2'].regions, 1260, 874),
    },
    {
      id: 1002, location: 'A2-1', timestamp: nowMs - 48 * 60_000, state: 'ok', source: 'auto',
      img: 'fruit0.jpg', width: 1260, height: 844,
      byClass: { '사과': 20, '수입과일': 14 }, count: 34,
      items: makeGridBoxes(ZONE_SEEDS['A2-1'].regions, 1260, 844),
    },
    {
      id: 1001, location: 'P06-1', timestamp: nowMs - 65 * 60_000, state: 'missing', source: 'counter',
      img: null, width: 1260, height: 844,
      byClass: { '감귤': 14, '샤인머스캣': 5 }, count: 19,
      items: [],
    },
  ];
  let nextHistId = 1009;

  // Image blob cache for fast preview / history-pair binary replies
  const blobCache = new Map();
  async function getImageBlob(imgName) {
    if (blobCache.has(imgName)) return blobCache.get(imgName);
    const res = await origFetch(imgUrl(imgName));
    const blob = await res.blob();
    blobCache.set(imgName, blob);
    return blob;
  }

  function makeLatestResult() {
    const rec = buildZoneRecord(activePlace);
    const now = Date.now();
    if (now >= nextAutoAt) {
      nextAutoAt = now + 60_000;
      lastCaptureAt = now;
      seq++;
      if (activePlace === 'B2-2') b2FrameIdx = (b2FrameIdx + 1) % B2_FRAMES.length;
    }
    const nextSec = Math.max(1, Math.ceil((nextAutoAt - now) / 1000));
    const capturedAt = nowKstTime(new Date(lastCaptureAt));
    const ageSec = Math.max(0, Math.round((now - lastCaptureAt) / 1000));
    return {
      ready: true,
      seq,
      location: activePlace,
      profile: activeModel,
      model: MODEL_META[activeModel].label,
      capturedAt,
      ageSec,
      nextCaptureInSec: nextSec,
      capturing: false,
      savedToDisk: !privacyMode,
      privacy: privacyMode || null,
      width: rec.width,
      height: rec.height,
      count: rec.count,
      byClass: rec.byClass,
      items: rec.items,
      stock: {
        remainingPct: rec.remainingPct,
        occupied: rec.occupied,
        capacity: rec.capacity,
        methodLabel: '상품별 개별 판독',
        byClassPct: rec.byClassPct,
        byClassCapacity: rec.byClassCapacity,
      },
      alert: {
        message: `${activePlace} 구역 실시간 판독 완료 · 현재 잔량 ${rec.remainingPct}% (${MODEL_META[activeModel].shortLabel})`,
      },
    };
  }

  function makeFloorStock() {
    const places = {};
    const tStr = nowKstTime(new Date(lastCaptureAt));
    for (const id of POSITIONS) {
      const rec = buildZoneRecord(id);
      places[id] = {
        ready: true,
        capturedAt: tStr,
        remainingPct: rec.remainingPct,
        occupied: rec.occupied,
        capacity: rec.capacity,
        methodLabel: '상품별 개별 판독',
        byClass: rec.byClass,
        byClassPct: rec.byClassPct,
        byClassCapacity: rec.byClassCapacity,
        classPeaks: rec.classPeaks,
      };
    }
    return {
      active: activePlace,
      places,
      productAlerts,
    };
  }

  function triggerCaptureNow() {
    seq++;
    lastCaptureAt = Date.now();
    nextAutoAt = lastCaptureAt + 60_000;
    if (privacyMode === 'body') {
      historyRows.unshift({
        id: nextHistId++,
        location: activePlace,
        timestamp: lastCaptureAt,
        state: 'body',
        source: 'manual',
        img: null,
        width: 1728,
        height: 1152,
        byClass: {},
        count: 0,
        items: [],
      });
      return { ok: true, seq, privacy: 'body' };
    }
    if (activePlace === 'B2-2') {
      b2FrameIdx = (b2FrameIdx + 1) % B2_FRAMES.length;
    } else {
      const rec = buildZoneRecord(activePlace);
      const nextByClass = {};
      const nextByPct = {};
      for (const [k, v] of Object.entries(rec.byClass)) {
        const cap = rec.byClassCapacity[k] || Math.max(v, 10);
        const delta = Math.random() < 0.55 ? -1 : 1;
        const nv = Math.max(1, Math.min(cap, v + delta));
        nextByClass[k] = nv;
        nextByPct[k] = Math.max(5, Math.min(100, Math.round((nv / cap) * 100)));
      }
      zoneOverrides[activePlace] = { byClass: nextByClass, byClassPct: nextByPct };
    }
    const fresh = buildZoneRecord(activePlace);
    historyRows.unshift({
      id: nextHistId++,
      location: activePlace,
      timestamp: lastCaptureAt,
      state: 'ok',
      source: 'manual',
      img: fresh.img,
      width: fresh.width,
      height: fresh.height,
      byClass: fresh.byClass,
      count: fresh.count,
      items: fresh.items,
    });
    return { ok: true, seq, location: activePlace, count: fresh.count };
  }

  // ---- YOLO Training Studio State (powers train/index.html) ----
  const DEFAULT_TRAIN_STATE = {
    classes: ['알배기', '콜라비', '레몬', '라임', '자몽', '토마토 팩', '딸기 팩'],
    photos: [
      {
        id: 'shelf_b2_full.jpg', name: 'B2-2_알배기_콜라비_만재.jpg', img: 'p5.jpg',
        boxes: [
          { cls: 0, x1: 0.13, y1: 0.05, x2: 0.25, y2: 0.18 },
          { cls: 0, x1: 0.28, y1: 0.05, x2: 0.44, y2: 0.18 },
          { cls: 0, x1: 0.45, y1: 0.05, x2: 0.56, y2: 0.25 },
          { cls: 0, x1: 0.39, y1: 0.27, x2: 0.50, y2: 0.48 },
          { cls: 0, x1: 0.17, y1: 0.21, x2: 0.26, y2: 0.42 },
          { cls: 1, x1: 0.65, y1: 0.04, x2: 0.72, y2: 0.13 },
          { cls: 1, x1: 0.62, y1: 0.13, x2: 0.69, y2: 0.22 },
          { cls: 1, x1: 0.69, y1: 0.12, x2: 0.76, y2: 0.22 },
          { cls: 1, x1: 0.60, y1: 0.25, x2: 0.68, y2: 0.35 },
          { cls: 1, x1: 0.70, y1: 0.23, x2: 0.78, y2: 0.33 },
        ],
      },
      {
        id: 'shelf_b2_low.jpg', name: 'B2-2_알배기_보충필요.jpg', img: 'p1.jpg',
        boxes: [
          { cls: 0, x1: 0.11, y1: 0.09, x2: 0.19, y2: 0.30 },
          { cls: 0, x1: 0.03, y1: 0.30, x2: 0.12, y2: 0.52 },
          { cls: 0, x1: 0.52, y1: 0.07, x2: 0.62, y2: 0.28 },
          { cls: 1, x1: 0.63, y1: 0.24, x2: 0.71, y2: 0.35 },
          { cls: 1, x1: 0.72, y1: 0.20, x2: 0.79, y2: 0.30 },
        ],
      },
      {
        id: 'shelf_citrus_01.jpg', name: 'A2-2_레몬_라임_자몽.jpg', img: 'fruit0.jpg',
        boxes: [
          { cls: 2, x1: 0.14, y1: 0.16, x2: 0.31, y2: 0.43 },
          { cls: 2, x1: 0.10, y1: 0.52, x2: 0.29, y2: 0.85 },
          { cls: 3, x1: 0.34, y1: 0.18, x2: 0.50, y2: 0.44 },
          { cls: 4, x1: 0.72, y1: 0.58, x2: 0.91, y2: 0.86 },
        ],
      },
      {
        id: 'shelf_tomato_pack.jpg', name: 'A1-1_토마토_방울토마토팩.jpg', img: 'pack.jpg',
        boxes: [
          { cls: 5, x1: 0.05, y1: 0.06, x2: 0.22, y2: 0.16 },
          { cls: 5, x1: 0.21, y1: 0.06, x2: 0.37, y2: 0.16 },
          { cls: 5, x1: 0.49, y1: 0.06, x2: 0.65, y2: 0.17 },
          { cls: 6, x1: 0.03, y1: 0.46, x2: 0.22, y2: 0.56 },
          { cls: 6, x1: 0.26, y1: 0.46, x2: 0.46, y2: 0.56 },
          { cls: 6, x1: 0.02, y1: 0.56, x2: 0.21, y2: 0.67 },
        ],
      },
      {
        id: 'shelf_citrus_02.jpg', name: 'A3-2_수입과일_미라벨샘플.jpg', img: 'fruit1.jpg',
        boxes: [],
      },
    ],
  };

  let trainStore = loadJson(LS_TRAIN, null) || JSON.parse(JSON.stringify(DEFAULT_TRAIN_STATE));
  const uploadedBlobs = new Map();
  const uploadedUrls = new Map();
  let trainJob = {
    running: false,
    stage: 'idle',
    epoch: 0,
    epochs: 50,
    progress: 0,
    metrics: {},
    logs: [
      '[MEDE GPU] NVIDIA GeForce RTX 4060 Laptop GPU (CUDA 13.2 · 시연 모드)',
      '[MODEL] 평면도 전체 51종 YOLO26s V2 로드 완료 (Precision 71.3%, mAP50 41.8%, 4.9ms/img)',
      '준비 완료. 사진을 선택해 박스를 그리거나 "🚀 YOLO 학습 시작"으로 시연할 수 있습니다.',
    ],
    timer: null,
  };

  function persistTrain() {
    const saveable = {
      classes: trainStore.classes,
      photos: trainStore.photos.filter(p => !p.uploaded),
    };
    saveJson(LS_TRAIN, saveable);
  }

  function computeDatasetStats() {
    const perClassBoxes = {};
    let totalBoxes = 0;
    let labeledPhotos = 0;
    for (const p of trainStore.photos) {
      const bs = p.boxes || [];
      if (bs.length) labeledPhotos++;
      totalBoxes += bs.length;
      for (const b of bs) {
        const cname = trainStore.classes[b.cls] || '상품';
        perClassBoxes[cname] = (perClassBoxes[cname] || 0) + 1;
      }
    }
    return {
      totalPhotos: trainStore.photos.length,
      labeledPhotos,
      totalBoxes,
      perClassBoxes,
    };
  }

  function startSimulatedTraining(body) {
    if (trainJob.running) return;
    const epochs = Math.max(5, Math.min(300, Number(body.epochs) || 50));
    const imgsz = Number(body.imgsz) || 640;
    const batch = Number(body.batch) || 4;
    const ds = computeDatasetStats();
    if (ds.labeledPhotos < 1 || ds.totalBoxes < 1) {
      throw new Error('최소 1장 이상의 라벨된 사진이 필요합니다.');
    }
    trainJob.running = true;
    trainJob.stage = 'preparing';
    trainJob.epoch = 0;
    trainJob.epochs = epochs;
    trainJob.progress = 3;
    trainJob.metrics = {};
    trainJob.logs = [
      `[TRAIN] YOLO26s GPU 학습 시작 (epochs=${epochs}, imgsz=${imgsz}, batch=${batch})`,
      `[DATA] 사진 ${ds.labeledPhotos}장 · 총 박스 ${ds.totalBoxes}개 · 클래스 ${trainStore.classes.length}종 분할 완료`,
      `[CUDA] RTX 4060 AMP FP16 활성화 · 시연용 고속 에폭 진행`,
    ];
    clearInterval(trainJob.timer);
    const step = Math.max(1, Math.round(epochs / 14));
    trainJob.timer = setInterval(() => {
      if (!trainJob.running) {
        clearInterval(trainJob.timer);
        return;
      }
      trainJob.stage = 'training';
      trainJob.epoch = Math.min(epochs, trainJob.epoch + step);
      const frac = trainJob.epoch / epochs;
      trainJob.progress = Math.min(99, Math.round(frac * 98));
      const boxLoss = (1.65 - 1.12 * Math.pow(frac, 0.7)).toFixed(3);
      const clsLoss = (2.10 - 1.48 * Math.pow(frac, 0.75)).toFixed(3);
      const m50 = Math.min(0.94, 0.24 + 0.68 * Math.pow(frac, 0.65));
      trainJob.metrics = { 'metrics/mAP50(B)': Number(m50.toFixed(4)) };
      trainJob.logs.push(
        `Epoch ${String(trainJob.epoch).padStart(3, ' ')}/${epochs} | box_loss ${boxLoss} | cls_loss ${clsLoss} | mAP50 ${(m50 * 100).toFixed(1)}% | 4.8ms`
      );
      if (trainJob.epoch >= epochs) {
        clearInterval(trainJob.timer);
        trainJob.running = false;
        trainJob.stage = 'done';
        trainJob.progress = 100;
        MODEL_META.custom.meta.metrics['metrics/mAP50(B)'] = Number(m50.toFixed(4));
        MODEL_META.custom.meta.trainedAt = '방금 전 (시연)';
        trainJob.logs.push(`[DONE] best.pt 저장 완료 (mAP50 ${(m50 * 100).toFixed(1)}%) · 실시간 추론 모델에 적용 준비 완료!`);
      }
    }, 650);
  }

  function autoLabelPhoto(photo, targetClassId, conf) {
    const density = conf < 0.25 ? 6 : conf < 0.45 ? 4 : 3;
    const boxes = [];
    const cols = density >= 6 ? 3 : 2;
    const rows = Math.ceil(density / cols);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (boxes.length >= density) break;
        const x1 = 0.12 + c * (0.76 / cols) + 0.02;
        const y1 = 0.16 + r * (0.68 / rows) + 0.02;
        const x2 = Math.min(0.94, x1 + (0.72 / cols) - 0.03);
        const y2 = Math.min(0.92, y1 + (0.64 / rows) - 0.03);
        boxes.push({ cls: targetClassId, x1, y1, x2, y2 });
      }
    }
    photo.boxes = boxes;
    return boxes;
  }

  async function buildHistoryPairResponse(row) {
    if (!row) return jsonResp({ error: 'not found' }, 404);
    if (row.state === 'body') return jsonResp({ privacy: 'body' }, 409);
    if (row.state === 'missing' || !row.img) return jsonResp({ error: 'missing' }, 404);
    const meta = {
      width: row.width,
      height: row.height,
      count: row.count,
      byClass: row.byClass,
      items: row.items || [],
    };
    const metaBytes = new TextEncoder().encode(JSON.stringify(meta));
    const jpgBlob = await getImageBlob(row.img);
    const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
    const out = new Uint8Array(4 + metaBytes.length + jpgBytes.length);
    new DataView(out.buffer).setUint32(0, metaBytes.length, false);
    out.set(metaBytes, 4);
    out.set(jpgBytes, 4 + metaBytes.length);
    return new Response(out.buffer, {
      status: 200,
      headers: { 'Content-Type': 'application/octet-stream' },
    });
  }

  async function handleDemoRequest(urlObj, init = {}) {
    const method = (init.method || 'GET').toUpperCase();
    const p = urlObj.pathname;

    // 1) /health
    if (p === '/health' || p.endsWith('/health')) {
      return jsonResp({
        ok: true,
        model: MODEL_META[activeModel].label,
        activeModel,
        device: 'RTX 4060 (HTML 시연)',
      });
    }

    // 2) Layout data (/twin/layout-data or ./layout-data.json)
    if (p === '/twin/layout-data' || p.endsWith('/twin/layout-data') || p.endsWith('/layout-data.json')) {
      if (method === 'GET') {
        const reqRev = urlObj.searchParams.get('rev');
        if (reqRev !== null && Number(reqRev) === layoutStore.revision) {
          return new Response(null, { status: 204 });
        }
        return jsonResp(layoutStore);
      }
      if (method === 'POST' || method === 'PUT') {
        const body = init.body ? JSON.parse(init.body) : {};
        layoutStore = {
          revision: (layoutStore.revision || 1) + 1,
          data: body.data || { cells: {}, groups: {}, catalog: [] },
        };
        saveJson(LS_LAYOUT, layoutStore);
        return jsonResp(layoutStore);
      }
    }

    // 3) Camera status (/camera/status or ./static-status.json)
    if (p === '/camera/status' || p.endsWith('/camera/status') || p.endsWith('/static-status.json')) {
      return jsonResp({
        camera: { connected: true, name: 'Canon EOS 70D (시연)' },
        streaming: true,
        fps: 12,
        location: activePlace,
        privacy: privacyMode || null,
      });
    }

    // 4) Camera places
    if (p === '/camera/places' || p.endsWith('/camera/places')) {
      if (method === 'POST') {
        const body = init.body ? JSON.parse(init.body) : {};
        if (body.active && POSITIONS.includes(body.active)) {
          activePlace = body.active;
          saveJson(LS_PLACE, activePlace);
          seq++;
          lastCaptureAt = Date.now();
        }
      }
      return jsonResp({ active: activePlace, positions: POSITIONS });
    }

    // 5) Floor stock
    if (p === '/camera/floor-stock' || p.endsWith('/camera/floor-stock')) {
      return jsonResp(makeFloorStock());
    }

    // 6) Product alert settings
    if (p === '/camera/product-alerts' || p.endsWith('/camera/product-alerts')) {
      if (method === 'POST') {
        const body = init.body ? JSON.parse(init.body) : {};
        const cid = String(body.cell);
        const cur = productAlerts[cid] || { cell: Number(cid), alertPct: 30, enabled: true, sound: true, fullCount: null, updated: 0 };
        if (body.alertPct != null) cur.alertPct = Math.max(5, Math.min(95, Number(body.alertPct)));
        if (body.enabled != null) cur.enabled = Boolean(body.enabled);
        if (body.sound != null) cur.sound = Boolean(body.sound);
        if (body.fullCount != null) cur.fullCount = Number(body.fullCount);
        if (body.resetBaseline) cur.fullCount = null;
        cur.updated = Date.now();
        productAlerts[cid] = cur;
        saveJson(LS_ALERTS, productAlerts);
        return jsonResp({ ok: true, alertSettings: cur, productAlerts });
      }
      return jsonResp({ productAlerts });
    }

    // 7) Latest result
    if (p === '/camera/latest-result' || p.endsWith('/camera/latest-result')) {
      return jsonResp(makeLatestResult());
    }

    // 8) Preview image
    if (p === '/camera/preview.jpg' || p.endsWith('/camera/preview.jpg')) {
      if (privacyMode === 'body') {
        return jsonResp({ privacy: 'body' }, 409);
      }
      const rec = buildZoneRecord(activePlace);
      const blob = await getImageBlob(rec.img);
      return new Response(blob, {
        status: 200,
        headers: { 'Content-Type': 'image/jpeg', 'X-Capture-Seq': String(seq) },
      });
    }

    // 9) Latest capture image
    if (p === '/camera/latest-capture.jpg' || p.endsWith('/camera/latest-capture.jpg')) {
      const rec = buildZoneRecord(activePlace);
      const blob = await getImageBlob(rec.img);
      return new Response(blob, {
        status: 200,
        headers: { 'Content-Type': 'image/jpeg', 'X-Capture-Seq': String(seq) },
      });
    }

    // 10) Capture now
    if (p === '/camera/capture-now' || p.endsWith('/camera/capture-now')) {
      await new Promise(r => setTimeout(r, 320));
      return jsonResp(triggerCaptureNow());
    }

    // 11) Archive history list
    if (p === '/camera/history' || p.endsWith('/camera/history')) {
      const filterLoc = urlObj.searchParams.get('location') || '';
      const before = Number(urlObj.searchParams.get('before') || 0);
      const totals = {};
      for (const row of historyRows) {
        totals[row.location] = (totals[row.location] || 0) + 1;
      }
      let items = historyRows.filter(r => !filterLoc || r.location === filterLoc);
      if (before > 0) items = items.filter(r => r.id < before);
      return jsonResp({
        active: activePlace,
        positions: POSITIONS,
        totals,
        items: items.map(({ items: _it, img: _im, ...rest }) => rest),
        more: false,
      });
    }

    // 12) Archive history pair (binary)
    if (p === '/camera/history-pair' || p.endsWith('/camera/history-pair')) {
      const id = Number(urlObj.searchParams.get('id'));
      const row = historyRows.find(r => r.id === id);
      return buildHistoryPairResponse(row);
    }

    // 13) YOLO Training Studio endpoints (/yolo/*)
    if (p === '/yolo/status') {
      return jsonResp({
        gpu: { cuda: true, name: 'NVIDIA GeForce RTX 4060 Laptop GPU (시연)', usedMb: 1940, totalMb: 8192 },
        activeModel,
        activeModelLabel: MODEL_META[activeModel].label,
        floorplanReady: true,
        floorplanMeta: MODEL_META.floorplan.meta,
        customReady: true,
        customMeta: MODEL_META.custom.meta,
        dataset: computeDatasetStats(),
        train: {
          running: trainJob.running,
          stage: trainJob.stage,
          epoch: trainJob.epoch,
          epochs: trainJob.epochs,
          progress: trainJob.progress,
          metrics: trainJob.metrics,
          logs: trainJob.logs,
        },
      });
    }

    if (p === '/yolo/photos') {
      return jsonResp({
        classes: trainStore.classes,
        photos: trainStore.photos,
      });
    }

    if (p.startsWith('/yolo/photo/')) {
      const pid = decodeURIComponent(p.slice('/yolo/photo/'.length));
      if (pid === 'delete' && method === 'POST') {
        const body = JSON.parse(init.body || '{}');
        trainStore.photos = trainStore.photos.filter(x => x.id !== body.id);
        uploadedBlobs.delete(body.id);
        if (uploadedUrls.has(body.id)) {
          URL.revokeObjectURL(uploadedUrls.get(body.id));
          uploadedUrls.delete(body.id);
        }
        persistTrain();
        return jsonResp({ ok: true });
      }
      if (uploadedBlobs.has(pid)) {
        const b = uploadedBlobs.get(pid);
        return new Response(b, { status: 200, headers: { 'Content-Type': b.type || 'image/jpeg' } });
      }
      const found = trainStore.photos.find(x => x.id === pid);
      const blob = await getImageBlob(found?.img || 'p5.jpg');
      return new Response(blob, { status: 200, headers: { 'Content-Type': 'image/jpeg' } });
    }

    if (p === '/yolo/classes' && method === 'POST') {
      const body = JSON.parse(init.body || '{}');
      if (Array.isArray(body.classes) && body.classes.length) {
        trainStore.classes = body.classes;
        persistTrain();
      }
      return jsonResp({ classes: trainStore.classes });
    }

    if (p === '/yolo/save-labels' && method === 'POST') {
      const body = JSON.parse(init.body || '{}');
      const photo = trainStore.photos.find(x => x.id === body.id);
      if (!photo) return jsonResp({ error: '사진을 찾을 수 없습니다.' }, 404);
      photo.boxes = Array.isArray(body.boxes) ? body.boxes : [];
      persistTrain();
      return jsonResp({ photo, dataset: computeDatasetStats() });
    }

    if (p === '/yolo/upload' && method === 'POST') {
      const name = urlObj.searchParams.get('filename') || ('upload_' + Date.now() + '.jpg');
      const id = 'up_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const blob = init.body instanceof Blob ? init.body : new Blob([init.body]);
      uploadedBlobs.set(id, blob);
      uploadedUrls.set(id, URL.createObjectURL(blob));
      const photo = { id, name, uploaded: true, boxes: [] };
      trainStore.photos.unshift(photo);
      return jsonResp({ photo });
    }

    if (p === '/yolo/capture-frame' && method === 'POST') {
      const rec = buildZoneRecord(activePlace);
      const id = 'cam_' + Date.now() + '.jpg';
      const photo = { id, name: `${activePlace}_캐논캡처_${nowKstTime().replace(/:/g, '')}.jpg`, img: rec.img, boxes: [] };
      trainStore.photos.unshift(photo);
      persistTrain();
      return jsonResp({ photo });
    }

    if (p === '/yolo/import-desktop' && method === 'POST') {
      const extras = [
        { id: 'desk_p3.jpg', name: 'ai사진_B2_채소매대_01.jpg', img: 'p3.jpg', boxes: [] },
        { id: 'desk_p4.jpg', name: 'ai사진_B2_채소매대_02.jpg', img: 'p4.jpg', boxes: [] },
      ];
      const added = [];
      let skippedCount = 0;
      for (const ex of extras) {
        if (trainStore.photos.some(x => x.id === ex.id)) {
          skippedCount++;
        } else {
          trainStore.photos.push(ex);
          added.push(ex);
        }
      }
      persistTrain();
      return jsonResp({ added, addedCount: added.length, skippedCount });
    }

    if (p === '/yolo/autolabel' && method === 'POST') {
      const body = JSON.parse(init.body || '{}');
      const targetClassId = Number(body.targetClassId) || 0;
      const conf = Number(body.conf) || 0.45;
      const targets = body.allUnlabeled
        ? trainStore.photos.filter(x => !(x.boxes && x.boxes.length))
        : trainStore.photos.filter(x => x.id === body.id);
      const updated = [];
      for (const ph of targets) {
        const boxes = autoLabelPhoto(ph, targetClassId, conf);
        updated.push({ id: ph.id, boxes, boxCount: boxes.length });
      }
      persistTrain();
      return jsonResp({ updated, dataset: computeDatasetStats() });
    }

    if (p === '/yolo/select-model' && method === 'POST') {
      const body = JSON.parse(init.body || '{}');
      if (MODEL_META[body.model]) {
        activeModel = body.model;
        saveJson(LS_MODEL, activeModel);
      }
      return jsonResp({ ok: true, activeModel, label: MODEL_META[activeModel].label });
    }

    if (p === '/yolo/train' && method === 'POST') {
      try {
        startSimulatedTraining(JSON.parse(init.body || '{}'));
        return jsonResp({ ok: true });
      } catch (err) {
        return jsonResp({ error: err.message }, 400);
      }
    }

    if (p === '/yolo/train/stop' && method === 'POST') {
      trainJob.running = false;
      clearInterval(trainJob.timer);
      trainJob.stage = 'idle';
      trainJob.logs.push('[STOP] 사용자 요청으로 시연 학습을 중단했습니다.');
      return jsonResp({ ok: true });
    }

    return null;
  }

  function shouldIntercept(urlObj) {
    const p = urlObj.pathname;
    if (p === '/health' || p.startsWith('/camera/') || p.startsWith('/yolo/') || p === '/twin/layout-data') {
      return true;
    }
    if (p.endsWith('/layout-data.json') || p.endsWith('/static-status.json')) {
      return true;
    }
    return false;
  }

  window.fetch = async function patchedFetch(input, init) {
    const rawUrl = typeof input === 'string' ? input : (input && input.url) || '';
    let urlObj;
    try {
      urlObj = new URL(rawUrl, location.href);
    } catch {
      return origFetch(input, init);
    }
    if (urlObj.origin === location.origin && shouldIntercept(urlObj)) {
      const resp = await handleDemoRequest(urlObj, init);
      if (resp) return resp;
    }
    return origFetch(input, init);
  };

  // Expose interactive demo scenario helpers for the top demo control bar
  window.MEDE_DEMO = {
    photoUrl(photo) {
      if (!photo) return '';
      if (uploadedUrls.has(photo.id)) return uploadedUrls.get(photo.id);
      return imgUrl(photo.img || 'p5.jpg');
    },
    getPrivacy: () => privacyMode,
    setPrivacy(mode) {
      privacyMode = mode === 'body' ? 'body' : '';
      return privacyMode;
    },
    setLowStockFrame() {
      privacyMode = '';
      activePlace = 'B2-2';
      saveJson(LS_PLACE, activePlace);
      b2FrameIdx = 4; // p1.jpg -> 알배기 28% (보충 알림!)
      seq++;
      lastCaptureAt = Date.now();
    },
    setNormalFrame() {
      privacyMode = '';
      activePlace = 'B2-2';
      saveJson(LS_PLACE, activePlace);
      b2FrameIdx = 0; // p5.jpg -> 알배기 83% (정상 진열!)
      seq++;
      lastCaptureAt = Date.now();
    },
    resetAll() {
      try {
        localStorage.removeItem(LS_LAYOUT);
        localStorage.removeItem(LS_ALERTS);
        localStorage.removeItem(LS_PLACE);
        localStorage.removeItem(LS_MODEL);
        localStorage.removeItem(LS_TRAIN);
      } catch {}
      location.reload();
    },
  };
})();
