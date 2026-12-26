import { whenApproaching } from './design/loading.mjs';
import {chapters, legends, formulaNotes, contextNotes, sceneEvidence} from './design/copy.mjs?v=2';
import {fallback, loadReference, random} from './design/reference.mjs';
import {makeRibbon, makeStudioEnv, makeGlowSprite} from './design/mesh.mjs';
import {buildSidechainExample, displacedCoordinates} from './design/schematic.mjs';

const stage = document.getElementById('design'), journey = document.getElementById('designJourney');
const canvas = document.getElementById('designCanvas'), webgl = document.getElementById('designWebGL');
const by = id => document.getElementById(id);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
// Use the same breakpoints as the panels, even with a visible scrollbar.
const mobileLayout = matchMedia('(max-width: 800px)');
const matrixLayout = matchMedia('(min-width: 1280px) and (min-height: 700px)');
const shortScreen = matchMedia('(max-height: 699px)');
const sideMatrix = () => graphMatrixOpen && matrixLayout.matches;
const DEFAULT_FOCUS = 7, DEFAULT_PAIR = 45, DEFAULT_K = 8;
let raw = fallback(), targetRaw = [], real = false, points = [], targetPoints = [], noise = [], edges = [], complexShift = { x: 0, y: 0, z: 0 };
let step = -1, progress = 0, local = 0, visible = true, raf = 0, gl = null;
let width = 0, height = 0, dpr = 1, detailAtoms = [], detailBonds = [], interfaceContacts = [], atomicMode = 'local', atomicAngle = .52, binderAtomTotal = 0;
const elementColors = { C: '#d2c5ac', N: '#82a9e2', O: '#e18a7b', S: '#e5c47f' }, targetElementColors = { C: '#8ea5b5', N: '#7ea4dc', O: '#d48680', S: '#d4bd82' }, radii = { C: .76, N: .71, O: .66, S: 1.05 };
const binderInterfaceSet = new Set([6, 9, 10, 29, 33]);
const targetInterfaceSet = new Set([70, 114, 118, 124, 126]);
// Display-only van der Waals spheres, not a solvent-excluded surface.
const surfaceRadii = { C: 1.70, N: 1.55, O: 1.52, S: 1.80 };
let targetSurfaceAtoms = [], binderSurfaceAtoms = [], targetSiteYaw = .52, inspectSite = false, fitMode = false, atomicZoom = false, atomicCenter = {x:0,y:0,z:0}, displayScale = 1, evalResidue = DEFAULT_FOCUS;
const meanPoint = arr => Object.fromEntries(['x','y','z'].map(k=>[k,arr.reduce((sum,p)=>sum+p[k],0)/Math.max(1,arr.length)]));
const siteIntroMs = 1500;
function syncSiteInspect() {
    const b = by('designSiteInspect');
    b.hidden = step !== 0 && step !== -1;
    b.disabled = !targetSurfaceAtoms.length;
    b.setAttribute('aria-pressed', String(inspectSite));
    const fit = by('designFit'); fit.disabled = !binderSurfaceAtoms.length; fit.hidden = b.hidden; fit.setAttribute('aria-pressed', String(fitMode));
    if (step === 0) updateLegend(0);
}
function buildTargetSurface(center, scaleFactor) {
    targetSurfaceAtoms = []; binderSurfaceAtoms = [];
    const binder = raw.flatMap(r => r.atoms).filter(a => surfaceRadii[a.element]);
    const contact = [];
    const transform = (a, site) => ({
        x: (a.x - center[0]) * scaleFactor, y: (a.y - center[1]) * scaleFactor,
        z: (a.z - center[2]) * scaleFactor, radius: surfaceRadii[a.element] * scaleFactor, site
    });
    if (real && binder.length) {
        binderSurfaceAtoms = binder.map(a=>({...transform(a,false),binder:true}));
        for (const r of targetRaw) {
            const atoms = r.atoms.filter(a => surfaceRadii[a.element]);
            const site = atoms.some(a => binder.some(b => (a.x-b.x)**2+(a.y-b.y)**2+(a.z-b.z)**2 <= 16));
            if (site) contact.push(r.resseq);
            targetSurfaceAtoms.push(...atoms.map(a => transform(a, site)));
        }
        // Orient binder to the right of PD-L1 and slightly towards the viewer.
        const mean = key => targetPoints.reduce((sum,p)=>sum+p[key],0)/targetPoints.length;
        targetSiteYaw = Math.atan2(-mean('z'), -mean('x')) - .45;
    }
    stage.dataset.targetContactResidues = contact.join(',');
    stage.dataset.targetSurfaceAtoms = String(targetSurfaceAtoms.length);
    syncSiteInspect();
}

function buildAtomicStudy(center, scaleFactor) {
    const collect = (list, chain, focusSet) => list.flatMap((r, idx) => {
        const seen = new Set();
        return r.atoms.filter(a => radii[a.element] && !seen.has(a.name) && seen.add(a.name))
            .map(a => ({ ...a, chain, residue: idx, resseq: r.resseq, focus: focusSet.has(r.resseq) }));
    });
    const binderAtoms = real ? collect(raw, 'A', binderInterfaceSet) : [];
    const targetFocusAtoms = real ? collect(targetRaw, 'B', targetInterfaceSet).filter(a => a.focus) : [];
    binderAtomTotal = binderAtoms.length;
    const allRaw = [...binderAtoms, ...targetFocusAtoms];
    const bonds = [], polar = [];
    for (let i = 0; i < allRaw.length; i++) {
        for (let j = i + 1; j < allRaw.length; j++) {
            const a = allRaw[i], b = allRaw[j];
            const distance = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
            if (a.chain === b.chain) {
                const same = a.residue === b.residue;
                const peptide = b.resseq === a.resseq + 1 && a.name === 'C' && b.name === 'N';
                if ((same || peptide) && distance > .6 && distance <= radii[a.element] + radii[b.element] + .25) bonds.push([i, j]);
            } else if (a.focus && b.focus && (a.element === 'N' || a.element === 'O') && (b.element === 'N' || b.element === 'O') && distance < 3.5) {
                polar.push([i, j, distance]);
            }
        }
    }
    detailAtoms = allRaw.map(a => ({
        ...a,
        x: (a.x - center[0]) * scaleFactor,
        y: (a.y - center[1]) * scaleFactor,
        z: (a.z - center[2]) * scaleFactor
    }));
    detailBonds = bonds;
    interfaceContacts = polar;

    // Pick a front-facing yaw angle that separates binder interface atoms and PD-L1 hotspot atoms clearly.
    const aFocus = detailAtoms.filter(a => a.chain === 'A' && a.focus);
    const bFocus = detailAtoms.filter(a => a.chain === 'B' && a.focus);
    atomicCenter = meanPoint([...aFocus,...bFocus]);
    atomicAngle = .52;
    if (aFocus.length && bFocus.length) {
        const avg = arr => ['x', 'y', 'z'].map(k => arr.reduce((s, v) => s + v[k], 0) / arr.length);
        const ca = avg(aFocus), cb = avg(bFocus), mid = [(ca[0] + cb[0]) / 2, (ca[1] + cb[1]) / 2, (ca[2] + cb[2]) / 2];
        let best = -Infinity;
        for (let i = 0; i < 72; i++) {
            const angle = i * Math.PI / 36, c = Math.cos(angle), s = Math.sin(angle);
            const sepX = Math.abs((ca[0] - cb[0]) * c + (ca[2] - cb[2]) * s);
            const depth = -(mid[0] - complexShift.x) * s + (mid[2] - complexShift.z) * c;
            const score = sepX * 2.2 + depth * .45;
            if (score > best) { best = score; atomicAngle = angle; }
        }
    }
    stage.dataset.atomicCount = String(binderAtomTotal);
    stage.dataset.atomicBondCount = String(bonds.length);
    stage.dataset.interfaceContacts = String(polar.length);
    by('designAtomicFocus').textContent = polar.length
        ? 'PD-L1とバインダーの間で3.5 Å未満のNとOのペア　' + polar.length + '組'
        : 'PD-L1との結合面の原子';
    updateAtomicMode();
}
function visibleAtomic(a) { return atomicMode === 'all' ? a.chain === 'A' : a.focus; }
function updateAtomicMode() {
    const count = detailAtoms.filter(visibleAtomic).length;
    stage.dataset.atomicMode = atomicMode;
    stage.dataset.atomicVisibleCount = String(count);
    by('designAtomicCount').textContent = count
        ? (atomicMode === 'all' ? count + ' / ' + binderAtomTotal + ' 原子（水素を除く）' : '結合面の原子' + count + '個（水素を除く）')
        : '参照構造を読み込めませんでした';
    for (const b of stage.querySelectorAll('[data-atomic-mode]')) {
        b.disabled = !detailAtoms.length;
        b.setAttribute('aria-pressed', String(b.dataset.atomicMode === atomicMode));
    }
    by('designAtomicFocus').hidden = atomicMode === 'all' || !detailAtoms.length;
    if(atomicMode !== 'local' || !detailAtoms.length) atomicZoom=false;
    by('designAtomicZoom').disabled=atomicMode!=='local'||!detailAtoms.length;
    by('designAtomicZoom').setAttribute('aria-pressed',String(atomicZoom));
    by('designAtomicZoom').textContent = atomicZoom ? '元の大きさに戻す' : '接触面を拡大';
}
for (const b of stage.querySelectorAll('[data-atomic-mode]')) b.addEventListener('click', () => { atomicMode = b.dataset.atomicMode; updateAtomicMode(); schedule(); });

by('designAtomicZoom').addEventListener('click',()=>{atomicZoom=!atomicZoom;updateAtomicMode();schedule();});
let graphFocus = DEFAULT_FOCUS, graphPair = DEFAULT_PAIR, graphK = DEFAULT_K, graphMode = 'adj', graphMessage = false, graphPitch = .20, graphProjected = [], graphPhase = 0, graphMatrixOpen = false;
let graphFrameKey = '', graphInitialAngle = .61, graphTransitionStart = -Infinity, graphFromAtoms = false, graphTransition = 1;
let graphGeometry = null, graphModel = null, geometryModule = null, graphAngle = .61, graphNeighbors = new Set();

function updateGraphStudy(rebuildGeometry = true) {
    if (rebuildGeometry) graphGeometry = real && geometryModule ? geometryModule.buildGeometry(raw) : null;
    graphModel = graphGeometry ? geometryModule.buildKnn(graphGeometry, graphK) : null;
    graphNeighbors = new Set(graphModel?.neighbors[graphFocus] || []);
    edges = graphModel ? graphModel.neighbors[graphFocus].map(j => [graphFocus, j]) : [];
    stage.dataset.graphSource = graphModel ? '8ZNL' : 'unavailable';
    stage.dataset.graphFocus = graphModel ? String(raw[graphFocus].resseq) : '';
    stage.dataset.graphPair = graphModel ? String(raw[graphPair].resseq) : '';
    stage.dataset.graphNeighborCount = String(edges.length); stage.dataset.graphK = String(graphK); stage.dataset.graphMode = graphMode; stage.dataset.graphPairNeighbor = String(graphNeighbors.has(graphPair)); graphFrameKey = '';
    const pair = graphModel ? geometryModule.describePair(graphGeometry, graphModel, graphFocus, graphPair) : null;
    by('designGraphDistance').textContent = pair ? pair.distance.toFixed(2) + ' Å' : '—';
    by('designGraphSeparation').textContent = pair ? String(pair.sequenceSeparation) : '—';
    by('designGraphStatus').textContent = pair ? '模型の点を選ぶか、下の選択欄で2点を指定してください。' : '参照構造を読み込めなかったため、近傍グラフを表示できません。';
    by('designGraphNeighbors').textContent = graphModel ? graphModel.neighbors[graphFocus].map(j => raw[j].aa + raw[j].resseq).join(' · ') : '—';
    by('designGraphMetrics').hidden = !pair; by('designGraphControls').hidden = !pair; by('designGraphHit').hidden = step !== 2 || !pair; by('designGraphMatrix').hidden = step !== 2 || !pair;
    if (pair) renderGraphUI(pair);
    if (step === 2) describeScene();
    by('designGraphLabels').hidden = step !== 2 || !pair;
    if (pair && rebuildGeometry) {
        const ids = [graphFocus, ...graphNeighbors], f = points[graphFocus], p = points[graphPair];
        let best = -Infinity;
        for (let i = 0; i < 72; i++) {
            const angle = i * Math.PI / 36, c = Math.cos(angle), sn = Math.sin(angle);
            const projected = v => [v.x * c + v.z * sn, v.y * .98 - (-v.x * sn + v.z * c) * .198, -v.x * sn + v.z * c];
            const a = projected(f), b = projected(p);
            const separation = Math.hypot(a[0] - b[0], a[1] - b[1]);
            const minNear = Math.min(...ids.filter(j => j !== graphFocus).map(j => { const q = projected(points[j]); return Math.hypot(a[0] - q[0], a[1] - q[1]); }));
            const vectors = ids.filter(j => j !== graphFocus).map(j => { const q = projected(points[j]); return Math.atan2(q[1] - a[1], q[0] - a[0]); });
            let minAngular = Math.PI;
            for (let j = 0; j < vectors.length; j++) for (let k = j + 1; k < vectors.length; k++) { const d = Math.abs(vectors[j] - vectors[k]); minAngular = Math.min(minAngular, d, 2 * Math.PI - d); }
            const score = separation * 1.5 + minNear * 1.3 + minAngular * .65 + (a[2] + b[2]) * .22;
            if (score > best) { best = score; graphAngle = angle; graphInitialAngle = angle; }
        }
    }
}

function graphLabelPositions(project) {
    const labels = by('designGraphLabels'); labels.hidden = step !== 2 || !graphModel;
    if (labels.hidden) return;
    const projected = points.map(project); graphProjected = projected;
    const a = projected[graphFocus], b = projected[graphPair], portrait = mobileLayout.matches;
    // Cache projected points so changes to the camera and parent transform invalidate labels.
    const key = [width, height, graphFocus, graphPair, a.x, a.y, b.x, b.y, graphPitch, graphAngle, sideMatrix()].join(':');
    if (key === graphFrameKey) return;
    graphFrameKey = key;
    const yaw = Math.round(Math.atan2(Math.sin(graphAngle), Math.cos(graphAngle)) * 180 / Math.PI);
    by('designGraphHit').setAttribute('aria-valuenow', String(yaw));
    stage.dataset.graphLayout = sideMatrix() ? 'side' : 'full';
    stage.dataset.graphFocusScreen = JSON.stringify([a.x, a.y]); stage.dataset.graphPairScreen = JSON.stringify([b.x, b.y]); stage.dataset.graphYaw = String(graphAngle);
    by('designGraphPairLabel').hidden = graphFocus === graphPair; by('designGraphPairLeader').hidden = graphFocus === graphPair;
    const ring = by('designGraphFocusRing'); ring.style.left = a.x + 'px'; ring.style.top = a.y + 'px';
    const placed = [];
    const origin = stage.getBoundingClientRect();
    const exclusions = [stage.querySelector('.design-copy'), by('designGraphPanel'), by('designGraphMatrix')]
        .filter(el => el.getClientRects().length)
        .map(el => {
            const box = el.getBoundingClientRect();
            return { x: box.left - origin.left, y: box.top - origin.top, w: box.width, h: box.height };
        });
    for (const [id, lineId, p, other] of [['designGraphFocusLabel', 'designGraphFocusLeader', a, b], ['designGraphPairLabel', 'designGraphPairLeader', b, a]]) {
        if (graphFocus === graphPair && id === 'designGraphPairLabel') continue;
        const el = by(id), leader = by(lineId), w = el.offsetWidth || 58, h = el.offsetHeight || 20;
        const offset = portrait ? 25 : 36;
        let best = null, bestScore = Infinity;
        // Search both a near and a far ring before sacrificing legibility.
        for (let i = 0; i < 32; i++) {
            const radius = i < 16 ? offset : offset + 38;
            const angle = i * Math.PI / 8, dx = Math.cos(angle), dy = Math.sin(angle);
            const x = p.x + dx * (radius + w / 2) - w / 2, y = p.y + dy * (radius + h / 2) - h / 2;
            if (x < 8 || x + w > width - 8 || y < 8 || y + h > height - 8) continue;
            const overlap = (q, r) => Math.max(0, Math.min(q.x + q.w, r.x + r.w + 8) - Math.max(q.x, r.x - 8)) * Math.max(0, Math.min(q.y + q.h, r.y + r.h + 8) - Math.max(q.y, r.y - 8));
            const rect = { x, y, w, h };
            let penalty = placed.some(otherBox => overlap(rect, otherBox)) ? 1e6 : 0;
            for (const q of projected) {
                const ddx = Math.max(x - q.x, 0, q.x - x - w);
                const ddy = Math.max(y - q.y, 0, q.y - y - h);
                const distance = Math.hypot(ddx, ddy);
                // A label must clear BOTH points, especially where a helix folds back.
                if ((q === a && distance < (portrait ? 17 : 29)) || (q === b && distance < 12)) penalty += 1e5;
                penalty += Math.max(0, 14 - distance) * 4;
            }
            penalty += (radius - offset) * 1.5;
            const outward = (p.x - other.x) * dx + (p.y - other.y) * dy;
            penalty += exclusions.reduce((v, r) => v + overlap(rect, r) * 3, 0);
            const score = penalty - outward * .09 + Math.abs(dy) * 2;
            if (score < bestScore) { bestScore = score; best = rect; }
        }
        const r = best || { x: Math.max(8, Math.min(width - w - 8, p.x + offset)), y: Math.max(8, Math.min(height - h - 8, p.y - h - offset)), w, h };
        placed.push(r); el.style.left = r.x + 'px'; el.style.top = r.y + 'px'; el.style.transform = 'none';
        const ex = Math.max(r.x, Math.min(r.x + r.w, p.x)), ey = Math.max(r.y, Math.min(r.y + r.h, p.y));
        const dx = ex - p.x, dy = ey - p.y, len = Math.hypot(dx, dy), inset = portrait ? 11 : 19;
        leader.style.left = (p.x + dx / Math.max(1, len) * inset) + 'px'; leader.style.top = (p.y + dy / Math.max(1, len) * inset) + 'px'; leader.style.width = Math.max(0, len - inset) + 'px'; leader.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)';
    }
}

let compare = 'close', choice = 'A';
let selectedResidue = DEFAULT_FOCUS;
function describeScene() {
    let description = chapters[step][2];
    // Keep the same instruction while selecting points so the model stays put.
    if (step === 2 && !graphModel) {
        description = 'アミノ酸を点で表し、立体構造の中で近いもの同士を線で結びます。';
    }
    if (!real && step === 1) description = '実験構造を読み込めなかったため、原子の配置を表示できません。';
    if (!real && step === 3) description = '配列の各文字が、模型のどの位置に対応するかを示します。';
    by('designDescription').textContent = description;
    by('designContext').textContent = contextNotes[step];
}
function updateLegend(n) {
    if (step >= 0) describeScene();
    const e = by('designLegend');
    const evidence = n === 0 && (fitMode || inspectSite) ? '実験構造を表示中' : sceneEvidence[n];
    const available = real && (n !== 2 || graphModel);
    by('designDisclosure').textContent =
        available ? evidence : '説明用の模式図';
    e.hidden = n === 4;
    const labels=n===0&&fitMode?['バインダー（実験構造）','PD-L1','結合面（接触残基）']:legends[n];
    e.replaceChildren(...labels.filter((_,i)=>!(n===0 && i>0 && !targetSurfaceAtoms.length)).map((label, i) => {
        const s = document.createElement('span'), dot = document.createElement('i');
        const cls = i === 0 ? '' : ((n === 0 && i === 1) || (n === 1 && i === 1)) ? ' target' : ' amber';
        dot.className = 'design-dot' + cls;
        s.append(dot, document.createTextNode(label));
        return s;
    }));
}
function sidechainExample(){return real?buildSidechainExample(raw[selectedResidue],points[selectedResidue],displayScale,choice,geometryModule?.backboneFeatures):null;}
function comparisonPoints(coords){return displacedCoordinates(coords,compare);}
function updateEvalSummary() {
    const el = by('designEvalSummary');
    if (!el) return;
    const isDiff = compare === 'different';
    el.textContent = isDiff ? '赤い線が長いほど、その位置のずれが大きいことを示します。' : 'ずれが小さく、2つの形はほぼ重なっています。';
    el.classList.toggle('is-warn', isDiff);
    const panel=by('designDeviationPanel');
    const valid=real&&geometryModule&&points.length;
    panel.hidden=!valid;
    if(!valid) return;
    const stats=geometryModule.fixedFrameDeviation(points,comparisonPoints(points),displayScale);
    stage.dataset.rmsd=stats.rmsd.toFixed(6);
    by('designRmsd').textContent=stats.rmsd.toFixed(2)+' Å';
    const bars=by('designDeviationBars');
    const maxDeviation=Math.ceil(Math.max(1,...geometryModule.fixedFrameDeviation(points,displacedCoordinates(points,'different'),displayScale).distances));
    by('designDeviationScale').textContent='0–'+maxDeviation+' Å';
    bars.replaceChildren(...stats.distances.map((v,i)=>{const b=document.createElement('span');b.style.height=Math.min(100,v/maxDeviation*100)+'%';b.classList.toggle('selected',i===evalResidue);b.title=residueLabel(i)+': '+v.toFixed(2)+' Å';return b;}));
    by('designDeviationSelect').value=String(evalResidue+1);
    by('designDeviationReadout').textContent=residueLabel(evalResidue)+'：'+stats.distances[evalResidue].toFixed(2)+' Å';
    stage.dataset.evalResidue=String(raw[evalResidue].resseq);

}
by('designDeviationSelect').addEventListener('input',e=>{evalResidue=Number(e.target.value)-1;updateEvalSummary();schedule();});
for (const b of stage.querySelectorAll('[data-compare]')) b.addEventListener('click', () => {
    compare = b.dataset.compare; stage.dataset.compare = compare;
    for (const x of stage.querySelectorAll('[data-compare]')) x.setAttribute('aria-pressed', String(x === b));
    updateEvalSummary(); schedule();
});
for (const b of stage.querySelectorAll('[data-aa-choice]')) b.addEventListener('click', () => {
    choice = b.dataset.aaChoice; stage.dataset.aaChoice = choice;
    for (const x of stage.querySelectorAll('[data-aa-choice]')) x.setAttribute('aria-pressed', String(x === b));
    by('designChoiceNote').textContent = ({ A: 'A：アラニン（小型・疎水性）', V: 'V：バリン（分岐鎖・疎水性）', S: 'S：セリン（極性・水酸基あり）' })[choice];
    if (gl) gl.updateSidechain();
    schedule();
});
const ctx = canvas.getContext('2d');
const buttons = [...stage.querySelectorAll('[data-design-jump]')];

const stops = [...journey.querySelectorAll('.design-stop')];
const scrub = by('designScrub');
const orbit = by('designOrbit');
const orbitReset = by('designOrbitReset');
let scrubProgress = null;
let manualAngle = null, renderedAngle = 0, pointer = null;

scrub.addEventListener('input', () => {
    stopAutoplay();
    inspectSite = fitMode = false;
    syncSiteInspect();
    scrubProgress = scrub.valueAsNumber / 100;
    schedule();
});

function turnTo(angle) {
    manualAngle = angle === null ? null : Math.atan2(Math.sin(angle), Math.cos(angle));
    const degrees = Math.round((manualAngle ?? 0) * 180 / Math.PI);
    orbit.setAttribute('aria-valuenow', String(degrees));
    orbit.setAttribute('aria-valuetext', angle === null ? '標準の向き' : degrees + '度');
    orbitReset.hidden = angle === null;
    by('designOrbitNote').querySelector('span').hidden = !orbitReset.hidden;
    schedule();
}
orbit.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    pointer = { id: e.pointerId, x: e.clientX, angle: renderedAngle };
    orbit.setPointerCapture(e.pointerId);
});
orbit.addEventListener('pointermove', e => {
    if (e.pointerId === pointer?.id) turnTo(pointer.angle + (e.clientX - pointer.x) * .01);
});
orbit.addEventListener('lostpointercapture', () => { pointer = null; });
orbit.addEventListener('keydown', e => {
    const delta = { ArrowLeft: -10, ArrowRight: 10, ArrowDown: -10, ArrowUp: 10 }[e.key];
    if (!delta && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    stopAutoplay();
    turnTo(delta ? (manualAngle ?? renderedAngle) + delta * Math.PI / 180 : e.key === 'Home' ? -Math.PI : Math.PI);
});
orbitReset.addEventListener('click', () => {
    turnTo(null);
    orbit.focus({ preventScroll: true });
});

const sequence = by('designSequence');
let sequenceState = '';
function sequenceButton(_, i) {
    const letter = document.createElement('button');
    letter.type = 'button';
    letter.dataset.position = String(i + 1);
    letter.setAttribute('aria-label', real ? residueLabel(i) : '参照配列なし');
    letter.addEventListener('click', () => selectGraph(i));
    return letter;
}
sequence.addEventListener('keydown', e => {
    const index = { ArrowLeft: graphFocus - 1, ArrowRight: graphFocus + 1, Home: 0, End: raw.length - 1 }[e.key];
    if (!Number.isInteger(index)) return;
    e.preventDefault();
    const next = sequence.children[index];
    if (next && !next.disabled) {
        selectGraph(index);
        next.focus({ preventScroll: true });
    }
});

function rebuild() {
    const center = ['x', 'y', 'z'].map(k => raw.reduce((s, p) => s + p[k], 0) / raw.length);
    const max = Math.max(...raw.map(p => Math.hypot(p.x - center[0], p.y - center[1], p.z - center[2])));
    const scaleFactor = 5.6 / max; displayScale=scaleFactor;
    points = raw.map(p => ({ x: (p.x - center[0]) * scaleFactor, y: (p.y - center[1]) * scaleFactor, z: (p.z - center[2]) * scaleFactor, aa: p.aa, ss: p.ss || 'loop' }));
    targetPoints = targetRaw.map(p => ({ x: (p.x - center[0]) * scaleFactor, y: (p.y - center[1]) * scaleFactor, z: (p.z - center[2]) * scaleFactor, aa: p.aa, ss: p.ss || 'loop' }));
    if (targetPoints.length) {
        const allPts = [...points, ...targetPoints];
        complexShift = {
            x: allPts.reduce((s, p) => s + p.x, 0) / allPts.length,
            y: allPts.reduce((s, p) => s + p.y, 0) / allPts.length,
            z: allPts.reduce((s, p) => s + p.z, 0) / allPts.length
        };
    } else {
        complexShift = { x: 0, y: 0, z: 0 };
    }
    buildTargetSurface(center, scaleFactor);
    buildAtomicStudy(center, scaleFactor);
    // Keep illustrative noise near the known binder pose; this is not collision-aware diffusion.
    const spread = real ? 10.5 : 15.5;
    noise = points.map((p, i) => ({ x: (random(i * 3 + 1) - .5) * spread, y: (random(i * 3 + 2) - .5) * spread, z: (random(i * 3 + 3) - .5) * spread }));
    updateGraphStudy();
    const picker=by('designSequenceSelect'); picker.disabled=!graphGeometry; picker.replaceChildren(...(real?raw.map((r,i)=>new Option(residueLabel(i),String(i))):[]));
    updateEvalSummary();
    sequenceState = '';
    sequence.replaceChildren(...raw.map(sequenceButton));
    sequence.hidden = by('designSequenceCount').hidden = !real;
    by('designSequenceHint').hidden = !graphGeometry;
    updateLegend(Math.max(0, step));
    updateSequence();
    if (gl) gl.rebuild();
}

function updateSequence(now = performance.now()) {
    const playing = autoplay || pausedAt !== null;
    const seqProgress = !motion.matches && playing && step === 3 ? clamp(((pausedAt ?? now) - autoplayStepStart) / 3600) : 1;
    const count = real && step === 3 ? Math.round(seqProgress * raw.length) : 0;
    // Scrolling and playback can trigger many frames between changes to the letters.
    const state = [step === 3, count, graphFocus, autoplay].join(':');
    if (state === sequenceState) return;
    sequenceState = state;
    if (playing) by('designSequenceCount').textContent = count + ' / ' + raw.length;
    selectedResidue = graphFocus; by('designSequenceSelect').value=String(selectedResidue); stage.dataset.sequenceFocus = String(raw[selectedResidue]?.resseq || selectedResidue + 1);
    by('designSequenceFocus').textContent = real ? '側鎖の例（模式図）' : '側鎖の例';
    by('designSequenceLabel').textContent = real ? '実験構造の配列（鎖A）' : '参照配列を読み込めませんでした';
    [...sequence.children].forEach((letter, i) => {
        const shown = i < count;
        const selected = shown && i === selectedResidue;
        const symbol = shown ? raw[i].aa : '·';
        if (letter.textContent !== symbol) letter.textContent = symbol;
        letter.classList.toggle('on', shown);
        letter.disabled = !shown || !graphGeometry;
        letter.setAttribute('aria-pressed', String(selected));
        letter.tabIndex = selected ? 0 : -1;
    });
    if (step === 3 && real && !autoplay) {
        const letter = sequence.children[selectedResidue];
        const x = letter.offsetLeft - sequence.scrollLeft;
        if (x < 0 || x + letter.offsetWidth > sequence.clientWidth) {
            sequence.scrollLeft = letter.offsetLeft - (sequence.clientWidth - letter.offsetWidth) / 2;
        }
    }
    updateRange();
    if (gl) gl.updateSidechain();
}

function updateRange() {
    if (!real || step !== 3 || !sequence.clientWidth || autoplay || pausedAt !== null) return;
    const box = sequence.getBoundingClientRect();
    const visibleLetters = [...sequence.children].filter(letter => {
        const bounds = letter.getBoundingClientRect();
        return bounds.left >= box.left - 1 && bounds.right <= box.right + 1;
    });
    if (!visibleLetters.length) return;
    const first = visibleLetters[0].dataset.position, last = visibleLetters.at(-1).dataset.position;
    by('designSequenceCount').textContent = first + '–' + last + ' / 全' + raw.length;
    const more = sequence.scrollWidth > sequence.clientWidth + 1;
    by('designSequenceHint').textContent = '選択中　' + (graphFocus + 1) + '番目（' + residueLabel(graphFocus) + '）' +
        (more ? '　↔ 左右にスクロール' : '');
}
sequence.addEventListener('scroll', updateRange, { passive: true });
by('designSequenceSelect').addEventListener('change',e=>selectGraph(Number(e.target.value)));
function setStep(n) {
    if (n === step) return;
    if (pausedAt !== null) stopAutoplay();
    graphFromAtoms = n === 2 && step === 1 && real; graphTransitionStart = performance.now(); step = n; stage.dataset.designStep = String(n);
    scrubProgress = null;
    if (n === 0) {
        step0IntroStart = null;
        stage.removeAttribute('data-exploring');
    }
    by('designGraphExplore').open = false;
    stage.querySelector('.design-sources').open = false;
    inspectSite = false; fitMode=false; syncSiteInspect();
    pointer = null;
    turnTo(null);
    orbit.hidden = by('designOrbitNote').hidden = n === 2;
    stage.querySelector('.design-formula-row').hidden = n !== 0;
    by('designTimeStep').hidden = n !== 0; by('designReplay').hidden = n !== 0;
    by('designAtomicPanel').hidden = n !== 1; by('designGraphPanel').hidden = n !== 2; by('designGraphMatrix').hidden = n !== 2 || !graphModel; by('designGraphHit').hidden = n !== 2 || !graphModel; graphFrameKey = '';
    if (n !== 2) { if (by('designGraphDetail').open) by('designGraphDetail').close(); setMatrixOpen(false); }
    by('designGraphLabels').hidden = n !== 2 || !graphModel; updateLegend(n);
    const c = chapters[n];
    by('designGraphPanel').scrollTop = 0;
    by('designEvaluate').scrollTop = 0;
    by('designKicker').textContent = '0' + (n + 1) + ' / 05 — ' + c[0];
    by('designTitle').textContent = c[1];
    by('designFormula').innerHTML = c[3];
    by('designFormulaNote').textContent = formulaNotes[n];
    by('designSequencePanel').hidden = n !== 3;
    by('designEvaluate').hidden = n !== 4;
    if(n===4){evalResidue=graphFocus;updateEvalSummary();}
    by('designPrev').disabled = n === 0;
    by('designNext').textContent = ['原子を見る →', '距離を測る →', '配列を見る →', '形を比べる →', '作品一覧へ ↑'][n];
    buttons.forEach((b, i) => { b.style.setProperty('--step-progress', '0'); if (i === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    measureNav();
}

const scenes = [journey, ...stops];
const sceneFromHash = () => scenes.findIndex(scene => '#' + scene.id === location.hash);
let inJourney = false;
let chosenPosition = null;
function releaseSelection() { chosenPosition = null; }
function syncAddress() {
    const url = '#' + scenes[step].id;
    if (location.hash !== url) history.replaceState(history.state, '', url);
}
function updateScroll() {
    if (stage.querySelector('dialog:modal')) return;
    const bounds = journey.getBoundingClientRect();
    inJourney = bounds.top <= 1 && bounds.bottom >= Math.min(innerHeight, stage.offsetHeight) - 1;
    if (shortScreen.matches) {
        inJourney = bounds.top <= 1 && bounds.bottom > 40;
        if (step === -1) setStep(Math.max(0, sceneFromHash()));
        if (inJourney) updateRange();
        schedule();
        return;
    }
    if (autoplay && !inJourney) stopAutoplay();
    const total = Math.max(1, journey.offsetHeight - stage.offsetHeight);
    progress = Math.max(0, Math.min(1, -journey.getBoundingClientRect().top / total));
    // Focusing a control may scroll the page to center it. Keep the chosen
    // scene until a scroll gesture, a page key, or a substantial scroll.
    if (!inJourney || (chosenPosition !== null && Math.abs(progress - chosenPosition) > .13)) releaseSelection();
    const n = chosenPosition === null ? Math.min(4, Math.floor(progress * 5)) : step;
    local = Math.max(0, Math.min(1, progress * 5 - n));
    setStep(n);
    if (inJourney && (sceneFromHash() !== -1 || bounds.top < -1)) syncAddress();
    by('designProgress').style.width = (progress * 100) + '%';
    updateSequence();
    schedule();
}

const autoplayButton = by('designAutoplay');
const replayButton = by('designReplay');
const autoplayDurations = [6500, 7500, 10000, 8000, 8500];
let autoplay = false, autoplayTimer = 0, autoplayStepStart = 0, step0IntroStart = null;
let pausedAt = null, pausedElapsed = 0, timeOffset = 0;
function syncAutoplayUI() {
    stage.dataset.autoplay = String(autoplay);
    if (autoplayButton) autoplayButton.textContent = autoplay ? '⏸ 一時停止' : pausedAt !== null ? '▶ 続きから再生' : '▶ 全5場面を再生';
    if (!autoplay) buttons.forEach(b => b.style.setProperty('--step-progress', '0'));
}
function stopAutoplay(pause = false) {
    if (!autoplay && !autoplayTimer && pausedAt === null) return;
    if (pause) {
        pausedAt = performance.now();
        pausedElapsed = pausedAt - autoplayStepStart;
    } else {
        pausedAt = null;
    }
    autoplay = false; clearTimeout(autoplayTimer); autoplayTimer = 0;
    syncAutoplayUI(); updateSequence(); schedule();
}
function scheduleAutoplayNext(targetStep, elapsed = 0) {
    clearTimeout(autoplayTimer);
    if (!autoplay) return;
    autoplayStepStart = performance.now() - elapsed;
    const delay = autoplayDurations[targetStep] - elapsed;
    autoplayTimer = setTimeout(() => {
        if (!autoplay) return;
        if (targetStep >= 4) { stopAutoplay(); return; }
        const nextStep = targetStep + 1;
        jump(nextStep);
        scheduleAutoplayNext(nextStep);
    }, delay);
}
function startAutoplay() {
    const resume = pausedAt !== null;
    if (resume) timeOffset += performance.now() - pausedAt;
    pausedAt = null;
    autoplay = true;
    if (!resume) {
        if (graphMatrixOpen) setMatrixOpen(false);
        stage.querySelector('.design-sources').open = false;
        jump(0);
        step0IntroStart = performance.now();
        scrubProgress = null;
        inspectSite = fitMode = false;
        syncSiteInspect();
    }
    syncAutoplayUI();
    scheduleAutoplayNext(step, resume ? pausedElapsed : 0);
    schedule();
}
autoplayButton.addEventListener('click', () => {
    if (autoplay) stopAutoplay(true);
    else startAutoplay();
});
if (replayButton) replayButton.addEventListener('click', () => {
    stopAutoplay();
    scrubProgress = null;
    inspectSite = false; fitMode=false; syncSiteInspect();
    step0IntroStart = performance.now();
    if (local >= .02) jump(0);
    schedule();
});
by('designSiteInspect').addEventListener('click', () => {
    if (!targetSurfaceAtoms.length || step !== 0) return;
    stopAutoplay(); scrubProgress = null; inspectSite = !inspectSite; fitMode=false;
    if (!inspectSite) step0IntroStart = performance.now() - siteIntroMs;
    syncSiteInspect(); schedule();
});
by('designFit').addEventListener('click',()=>{if(!real||step!==0)return;stopAutoplay();scrubProgress=null;fitMode=!fitMode;inspectSite=false;if(!fitMode)step0IntroStart=performance.now()-siteIntroMs;syncSiteInspect();schedule();});
function jump(n) {
    // Short screens scroll through a single scene. They must never infer a scene
    // change from the user scrolling down to reach the controls.
    setStep(n);
    const top = scrollY + journey.getBoundingClientRect().top;
    const offset = shortScreen.matches || n === 0 ? 0 : scenes[n].offsetTop;
    chosenPosition = shortScreen.matches ? null : offset / Math.max(1, journey.offsetHeight - stage.offsetHeight);
    window.scrollTo({ top: top + offset, behavior: 'instant' });
    if (shortScreen.matches) {
        progress = (n + .5) / scenes.length;
        local = n === 0 ? 0 : 1;
        by('designProgress').style.width = (n + 1) * 20 + '%';
        dimensions();
        updateSequence();
    }
    updateScroll();
    syncAddress();
}

function followScene() {
    const n = sceneFromHash();
    if (n === -1) return;
    stopAutoplay();
    jump(n);
}
window.addEventListener('hashchange', followScene);
document.addEventListener('click', event => {
    const anchor = event.target.closest('a[href^="#"]');
    if (!anchor || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (anchor.hasAttribute('data-graph-example')) by('designGraphReset').click();
    if (anchor.hash === location.hash && sceneFromHash() !== -1) followScene();
});
buttons.forEach((b, i) => b.addEventListener('click', () => { stopAutoplay(); jump(i); }));
stage.querySelector('.design-step-nav').addEventListener('keydown', e => {
    const n = { ArrowLeft: step - 1, ArrowRight: step + 1, Home: 0, End: buttons.length - 1 }[e.key];
    if (!buttons[n]) return;
    e.preventDefault();
    buttons[n].focus({ preventScroll: true });
    buttons[n].click();
});
by('designPrev').addEventListener('click', () => { stopAutoplay(); jump(Math.max(0, step - 1)); });
by('designNext').addEventListener('click', () => {
    stopAutoplay();
    if (step < 4) return jump(step + 1);
    location.assign(stage.querySelector('.design-top a').href);
});
function handleScrollGesture(event) {
    if (event.target.closest?.('dialog, #designGraphPanel, #designEvaluate, #designSequencePanel, .design-sources')) return;
    releaseSelection();
    if (autoplay) stopAutoplay();
}
window.addEventListener('wheel', handleScrollGesture, { passive: true });
window.addEventListener('touchmove', handleScrollGesture, { passive: true });
window.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.target.closest?.('button, input, select, summary, dialog')) return;
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(event.key)) releaseSelection();
});
window.addEventListener('touchstart', e => { if (autoplay && e.target !== autoplayButton) stopAutoplay(); }, { passive: true });
stage.addEventListener('pointerdown', e => { if ((autoplay || pausedAt !== null) && !autoplayButton.contains(e.target)) stopAutoplay(); });
window.addEventListener('keydown', e => { if ((e.target !== autoplayButton || e.key === 'Escape') && autoplay && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Space', ' ', 'Home', 'End', 'Escape'].includes(e.key)) stopAutoplay(); });

let modelY = 0, modelSpace = 0;
function measureNav() {
    const bottom = stage.querySelector('.design-bottom');
    const copy = stage.querySelector('.design-copy');
    stage.style.setProperty('--design-copy-end', (copy.offsetTop + copy.offsetHeight) + 'px');
    stage.style.setProperty('--design-nav-height', (stage.offsetHeight - bottom.offsetTop) + 'px');
    const panel = [null, by('designAtomicPanel'), by('designGraphPanel'), by('designSequencePanel'), by('designEvaluate')][step];
    const start = copy.offsetTop + copy.offsetHeight;
    const end = (panel || bottom).offsetTop;
    modelY = (start + end) / 2;
    modelSpace = Math.max(130, end - start);
    stage.style.setProperty('--model-end', (stage.offsetHeight - end) + 'px');
    graphFrameKey = '';
    if (step === 2) delete stage.dataset.graphLayout;
    schedule();
}

function dimensions() {
    const rect = stage.getBoundingClientRect(); measureNav();
    if (!rect.width || !rect.height) return;
    width = rect.width; height = rect.height; dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    if (gl) gl.resize(); graphFrameKey = ''; if (graphModel) drawMatrix();
    updateRange();
    schedule();
}

const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };

function geometry(now = performance.now()) {
    let u = 1, siteOnly = false;
    if (step === 0) {
        if (fitMode && real) { u=1; }
        else if (inspectSite && real) { siteOnly = true; u = 0; }
        else if (scrubProgress !== null) { u = .90 * scrubProgress; }
        else if (motion.matches) { u = .90; }
        else if (autoplay || pausedAt !== null) {
            const elapsed = now - autoplayStepStart;
            siteOnly = real && elapsed < siteIntroMs;
            const t = clamp((elapsed - (real ? siteIntroMs : 0)) / 4800);
            u = .90 * ease(t);
        } else if (local < .02) {
            if (step0IntroStart === null) step0IntroStart = now;
            const elapsed = now - step0IntroStart;
            siteOnly = real && elapsed < siteIntroMs;
            const t = clamp((elapsed - (real ? siteIntroMs : 0)) / 4500);
            u = .90 * ease(t);
        } else {
            u = .90 * ease(local);
        }
    } else if (step === 1) {
        u = motion.matches || atomicZoom ? 1 : .90 + .10 * ease(local / .70);
    }
    const ribbon = real && step >= 1 ? (step === 1 ? ease((u - .94) / .06) : 1) : 0;
    const coords = points.map((p, i) => { const swirl = (1 - u) * u * 1.2; return { x: noise[i].x + (p.x - noise[i].x) * u + Math.sin(i * .73) * swirl, y: noise[i].y + (p.y - noise[i].y) * u + Math.cos(i * .49) * swirl, z: noise[i].z + (p.z - noise[i].z) * u }; });
    return { u, ribbon, coords, siteOnly };
}

let lastFrame = -Infinity;
function graphArrival(){return motion.matches?1:Math.max(0,1-Math.abs(graphPhase-.84)/.16);}
function signalProgress(i){return motion.matches?1:clamp((graphPhase-i/Math.max(1,edges.length)*.24)/.66);}
function draw(now) {
    raf = 0; if (!visible || document.hidden || !width || !height) return;
    if (!motion.matches && now - lastFrame < 24) { raf = requestAnimationFrame(draw); return; }
    lastFrame = now;
    graphTransition = step === 2 && graphFromAtoms && !motion.matches ? ease((now - graphTransitionStart) / 800) : 1;
    graphPhase = motion.matches ? 1 : (now % 2000) / 2000;
    if (autoplay && step === 3) updateSequence(now);
    if (autoplay && !motion.matches && buttons[step]) {
        const dur = autoplayDurations[step] || 8000;
        buttons[step].style.setProperty('--step-progress', clamp((now - autoplayStepStart) / dur).toFixed(3));
    }
    const g = geometry(pausedAt ?? now);
    // In manual exploration, the same scroll position should always show
    // the same angle. Only explicit playback turns the camera with time.
    const playing = autoplay || pausedAt !== null;
    const clock = (pausedAt ?? now) - timeOffset;
    const yaw = motion.matches ? 0 : playing ? .16 * Math.sin(clock * .00035) : .16 * Math.sin(local * Math.PI);
    const orbitPhase = motion.matches ? 0 : playing ? clock * .00012 : .48 * ease(local);
    if (step === 0) {
        const tVal = Math.max(0, 1 - g.u / .90);
        if (scrubProgress === null) scrub.value = String(Math.round(100 * (1 - tVal)));
        if (!stage.hasAttribute('data-exploring') && (tVal < .18 || scrubProgress !== null || inspectSite || fitMode || motion.matches)) {
            stage.setAttribute('data-exploring', '');
        }
        by('designPercent').textContent = scrub.value + '%';
        by('designTimeStep').textContent = 't = ' + tVal.toFixed(2);
    }
    stage.dataset.siteOnly = String(g.siteOnly);
    stage.dataset.fitVisible=String(step===0&&real&&fitMode);
    stage.dataset.atomicZoom=String(step===1&&real&&atomicZoom);
    const autoAngle = step === 0 && real ? targetSiteYaw + (g.siteOnly || fitMode ? 0 : yaw)
        : step === 2 ? graphAngle
        : step === 1 && real && atomicMode === 'local' ? atomicAngle + yaw
        : .52 + orbitPhase;
    const angle = manualAngle ?? autoAngle;
    renderedAngle = angle;
    if (gl) { try { gl.draw(g, angle); stage.classList.add('design-gl'); } catch { gl.dispose(); gl = null; stage.classList.remove('design-gl'); } }
    if (!gl && ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, width, height);
        const portrait = mobileLayout.matches, wide = sideMatrix();
        const cx = width * (step === 2 && wide ? .51 : portrait ? .50 : step >= 3 ? .70 : .67);
        const cy = portrait ? modelY : height * (step === 2 ? .43 : .45);
        const showTarget = real && targetPoints.length && (step === 0 || step === 1 || step === 4);
        const shift = step===1&&atomicZoom&&real?atomicCenter:showTarget ? complexShift : { x: 0, y: 0, z: 0 };
        const scale = Math.min(width * (portrait ? .040 : .035), portrait ? modelSpace / 12 : height * .045) * (step===1&&atomicZoom?1.25:showTarget ? .78 : step === 2 && wide ? .76 : portrait&&step===3?1.19:1);
        const a = Math.cos(angle), b = Math.sin(angle);
        const project = v => { const vx = v.x - shift.x, vy = v.y - shift.y, vz = v.z - shift.z; const x = vx * a + vz * b, z = -vx * b + vz * a; const k = 1 / (1 + (step === 0 || step === 2 ? -z : z) * .025); return { x: cx + x * scale * k, y: cy - (step === 2 ? vy * Math.cos(graphPitch) - z * Math.sin(graphPitch) : vy) * scale * k, z, k }; };
        const trace = (q, color, w) => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(q[0].x, q[0].y); for (let i = 1; i < q.length - 1; i++) ctx.quadraticCurveTo(q[i].x, q[i].y, (q[i].x + q[i + 1].x) / 2, (q[i].y + q[i + 1].y) / 2); ctx.lineTo(q.at(-1).x, q.at(-1).y); ctx.stroke(); };
        const showSurface = step === 0 && real && targetSurfaceAtoms.length > 0;
        stage.dataset.targetSurfaceVisible = String(showSurface);
        if (showSurface) {
            const atoms = (fitMode?[...targetSurfaceAtoms,...binderSurfaceAtoms]:targetSurfaceAtoms).map(a=>({...project(a), radius:a.radius, site:a.site,binder:a.binder})).sort((a,b)=>a.z-b.z);
            for (const a of atoms) {
                const radius = a.radius * scale * a.k;
                const gradient = ctx.createRadialGradient(a.x-radius*.30,a.y-radius*.35,0,a.x,a.y,radius);
                gradient.addColorStop(0,a.binder?'#a7efdc':a.site?'#f2d39a':'#94aebc');
                gradient.addColorStop(1,a.binder?'#2b8e8b':a.site?'#98713e':'#344e61');
                ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(a.x,a.y,radius,0,Math.PI*2);ctx.fill();
            }
        } else if (showTarget) trace(targetPoints.map(project), 'rgba(110,148,174,.30)', 4.5);
        const p = g.coords.map(project);
        const line = (i, j, color, w) => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(p[i].x, p[i].y); ctx.lineTo(p[j].x, p[j].y); ctx.stroke(); };
        if (step === 2) { for (const [i, j] of edges) { line(i, j, j === graphPair ? '#fff0c7' : 'rgba(228,190,132,.82)', j === graphPair ? 2.5 : 1.6); if (graphMessage) { const pa = p[j], pb = p[i], phase=signalProgress(edges.findIndex(e=>e[1]===j)); ctx.fillStyle = '#fff0c7'; ctx.beginPath(); ctx.arc(pa.x + (pb.x - pa.x) * phase, pa.y + (pb.y - pa.y) * phase, 3, 0, Math.PI * 2); ctx.fill(); } } if (graphModel && graphPair !== graphFocus && !graphNeighbors.has(graphPair)) { ctx.setLineDash([4, 5]); line(graphFocus, graphPair, '#b2c1c8', 1.4); ctx.setLineDash([]); } }
        if (step === 4) {
            const cmp = comparisonPoints(g.coords).map(project);
            trace(cmp, 'rgba(228,190,132,.85)', 5);
            ctx.strokeStyle = compare === 'different' ? 'rgba(242,115,102,.75)' : 'rgba(111,227,189,.45)'; ctx.lineWidth = 1.3;
            for (let i = 0; i < p.length; i++) { ctx.lineWidth=i===evalResidue?3:1;ctx.beginPath(); ctx.moveTo(p[i].x, p[i].y); ctx.lineTo(cmp[i].x, cmp[i].y); ctx.stroke(); }
        }
        if (g.u > .12 && !(step===0&&fitMode)) trace(p, 'rgba(127,212,209,' + (Math.pow(g.u, 1.6) * (step === 2 ? .22 : .88)) + ')', step === 1 || step === 4 ? 5 : 2.6);
        if (step === 0 && !g.siteOnly && !fitMode) { ctx.fillStyle = '#96bac7'; ctx.globalAlpha = .24 * (1 - g.u); for (let i = 0; i < 220; i++) { const v = project({ x: (random(i * 3 + 500) - .5) * 24, y: (random(i * 3 + 501) - .5) * 22, z: (random(i * 3 + 502) - .5) * 25 }); ctx.beginPath(); ctx.arc(v.x, v.y, .6 + random(i + 750) * 1.3, 0, Math.PI * 2); ctx.fill(); } }
        if (!g.siteOnly && !(step===0&&fitMode)) p.map((v, i) => ({ ...v, i })).sort((a, b) => step === 0 ? a.z - b.z : b.z - a.z).forEach(v => { const r = (step === 2 ? (graphModel && v.i === graphFocus ? 8 : graphModel && v.i === graphPair ? 6 : graphNeighbors.has(v.i) ? 5 : 2.8) : step === 3 && v.i === selectedResidue ? 7.5 : 2.4 + g.u * 2.2) * v.k; ctx.beginPath(); ctx.arc(v.x, v.y, r, 0, Math.PI * 2); ctx.fillStyle = step === 2 ? (graphModel && v.i === graphFocus ? '#ffe1a6' : graphModel && v.i === graphPair ? '#fff0c7' : graphNeighbors.has(v.i) ? '#d5b17c' : '#63939d') : step === 3 && real ? (v.i === selectedResidue ? '#fff0c7' : graphNeighbors.has(v.i) ? '#e4be84' : '#7fd4d1') : '#7fd4d1'; ctx.globalAlpha = .7 + .25 * g.u; ctx.fill(); });
        ctx.globalAlpha = 1;
        if(step===2&&graphMessage&&graphModel){const f=p[graphFocus];ctx.strokeStyle='#ffe1a6';ctx.lineWidth=2;ctx.beginPath();ctx.arc(f.x,f.y,12+5*graphArrival(),0,Math.PI*2);ctx.stroke();}
        if(step===3&&real){const sc=sidechainExample();if(sc){const q=sc.atoms.map(project);for(const [i,j] of sc.bonds){ctx.strokeStyle='#e5d7be';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(q[i].x,q[i].y);ctx.lineTo(q[j].x,q[j].y);ctx.stroke();}q.forEach((a,i)=>{ctx.fillStyle=sc.atoms[i].element==='O'?'#f07a6d':sc.atoms[i].element==='N'?'#82a9e2':i<3?'#7fd4d1':'#eec480';ctx.beginPath();ctx.arc(a.x,a.y,4,0,Math.PI*2);ctx.fill();});}}
        if (step === 2) graphLabelPositions(project);
        if (step === 1 && real && g.ribbon > .94) { const q = detailAtoms.map(project); for (const [i, j] of detailBonds) { if (!visibleAtomic(detailAtoms[i]) || !visibleAtomic(detailAtoms[j])) continue; ctx.strokeStyle = detailAtoms[i].chain === 'B' ? '#708798' : '#8a989b'; ctx.lineWidth = atomicMode === 'local' ? 2.4 : 1.3; ctx.beginPath(); ctx.moveTo(q[i].x, q[i].y); ctx.lineTo(q[j].x, q[j].y); ctx.stroke(); } if (atomicMode === 'local') { ctx.setLineDash([4, 4]); ctx.strokeStyle = '#f2cc84'; ctx.lineWidth = 1.6; for (const [i, j] of interfaceContacts) { ctx.beginPath(); ctx.moveTo(q[i].x, q[i].y); ctx.lineTo(q[j].x, q[j].y); ctx.stroke(); } ctx.setLineDash([]); } q.map((pt, i) => ({ ...pt, i })).filter(pt => visibleAtomic(detailAtoms[pt.i])).sort((a, b) => b.z - a.z).forEach(pt => { const at = detailAtoms[pt.i]; ctx.fillStyle = (at.chain === 'B' ? targetElementColors : elementColors)[at.element]; ctx.beginPath(); ctx.arc(pt.x, pt.y, (atomicMode === 'local' ? 3.5 : 2.5) * (at.element === 'S' ? 1.25 : 1) * pt.k, 0, Math.PI * 2); ctx.fill(); }); }
    }
    // Publish the position only after submitting the draw. A chapter change
    // updates the DOM earlier than its WebGL frame, especially on slow GPUs.
    const position = progress.toFixed(5);
    if (stage.dataset.renderedProgress !== position) stage.dataset.renderedProgress = position;
    const introPlaying = step === 0 && local < .02 && scrubProgress === null && !inspectSite && !fitMode && g.u < .90;
    const graphPlaying = step === 2 && (graphMessage || graphTransition < 1);
    if (!motion.matches && pausedAt === null && (autoplay || introPlaying || graphPlaying)) schedule();
}
function schedule() { if (visible && !raf) raf = requestAnimationFrame(draw); }

function initGL(T) {
    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(dpr);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setClearColor(0x070c12, 0);
    webgl.append(renderer.domElement);

    const scene = new T.Scene(), camera = new T.PerspectiveCamera(42, 1, .1, 480), group = new T.Group(), inner = new T.Group();
    const envRT = makeStudioEnv(T, renderer);
    scene.environment = envRT.texture;
    group.add(inner);
    scene.add(group);
    scene.add(new T.HemisphereLight(0xd2f7f4, 0x1a2c3d, 0.9));
    const key = new T.DirectionalLight(0xfff1dc, 2.2); key.position.set(-6, 9, 12); scene.add(key);
    const rim = new T.DirectionalLight(0x7fd4e2, 2.4); rim.position.set(8, 4, -9); scene.add(rim);
    const fill = new T.DirectionalLight(0xd4b384, 0.85); fill.position.set(-4, -6, 6); scene.add(fill);

    const geom = new T.SphereGeometry(.115, 20, 14);
    const mat = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .28, metalness: .06, clearcoat: .45, clearcoatRoughness: .25 });
    const ribbonMat = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .32, metalness: .05, clearcoat: .38, clearcoatRoughness: .26, side: T.DoubleSide, transparent: true });
    const targetRibbonMat = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .42, metalness: .04, clearcoat: .24, side: T.DoubleSide, transparent: true, opacity: .34, depthWrite: false });
    const comparisonMat = new T.MeshPhysicalMaterial({ color: 0xe8c186, roughness: .36, metalness: .06, clearcoat: .3, clearcoatRoughness: .3, side: T.DoubleSide, transparent: true, opacity: .82, depthWrite: false });
    const glowTex = makeGlowSprite(T);
    const dustGeo = new T.BufferGeometry();
    dustGeo.setAttribute('position', new T.Float32BufferAttribute(Array.from({ length: 340 * 3 }, (_, i) => (random(i + 5000) - .5) * 26), 3));
    const dustMat = new T.PointsMaterial({ map: glowTex, color: 0xaad8de, size: .28, transparent: true, opacity: .45, depthWrite: false, blending: T.AdditiveBlending });
    const dust = new T.Points(dustGeo, dustMat); group.add(dust);

    const surfaceGeo = new T.SphereGeometry(1, 16, 12);
    const surfaceMat = new T.MeshStandardMaterial({ roughness: .72, metalness: .02 });
    let targetSurface = null, binderSurface=null;
    const focusHalo=new T.Mesh(new T.TorusGeometry(.43,.045,10,32),new T.MeshBasicMaterial({color:0xffe1a6}));inner.add(focusHalo);
    const atomGeo = new T.SphereGeometry(.13, 18, 12);
    const atomMat = new T.MeshPhysicalMaterial({ roughness: .26, metalness: .08, clearcoat: .5, clearcoatRoughness: .2 });
    const bondGeo = new T.CylinderGeometry(.042, .042, 1, 10);
    const bondMat = new T.MeshPhysicalMaterial({ color: 0xc9d7db, roughness: .35, metalness: .1, clearcoat: .3 });
    const rodGeo = new T.CylinderGeometry(.068, .068, 1, 14);
    const rodMat = new T.MeshPhysicalMaterial({ color: 0x76c2c4, roughness: .32, metalness: .06, clearcoat: .35 });
    const devBeamGeo = new T.CylinderGeometry(.032, .032, 1, 8);
    const devBeamMat = new T.MeshBasicMaterial({ color: 0xf27366, transparent: true, opacity: .82 });

    // 3D schematic sidechain group for Step 04 (ProteinMPNN A / V / S live morph on focal residue)
    const sidechainGroup = new T.Group();
    const scSphereGeo = new T.SphereGeometry(.22, 18, 12);
    const scBondGeo = new T.CylinderGeometry(.062, .062, 1, 10);
    const scCarbonMat = new T.MeshPhysicalMaterial({ color: 0xeec480, roughness: .24, metalness: .08, clearcoat: .5 });
    const scOxygenMat = new T.MeshPhysicalMaterial({ color: 0xf07a6d, roughness: .22, metalness: .06, clearcoat: .55 });
    const scBondMat = new T.MeshPhysicalMaterial({ color: 0xe5d7be, roughness: .30, metalness: .1, clearcoat: .35 });
    const scHaloRing = new T.Mesh(new T.TorusGeometry(.48, .022, 10, 40), new T.MeshBasicMaterial({ color: 0xf5d49b, transparent: true, opacity: .82 }));
    inner.add(sidechainGroup);

    const yAxis = new T.Vector3(0, 1, 0), from = new T.Vector3(), to = new T.Vector3(), delta = new T.Vector3();
    const obj = new T.Object3D(), teal = new T.Color('#80d4d1'), gold = new T.Color('#ebb971'), graphMuted = new T.Color('#426675'), graphGold = new T.Color('#d6ac6d'), graphIvory = new T.Color('#fff0c7'), projected = new T.Vector3();
    const graphRodGeo = new T.CylinderGeometry(.026, .026, 1, 12), graphRodMat = new T.MeshBasicMaterial({ color: 0xffffff });
    let graphRods = null, graphSignals = null, graphDashed = null, polarLines = null, devBeams = null;
    const signalGeo = new T.SphereGeometry(.072, 12, 8), signalMat = new T.MeshBasicMaterial({ color: 0xffe6a5 });
    let spheres = null, lines = null, trails = null, compareLine = null, backbone = null, ribbon = null, targetRibbon = null, comparisonRibbon = null, atomDetail = null, bondDetail = null, atomicRenderMode = null, lastCompare = null;

    function addScSegment(a, b) {
        delta.subVectors(b, a); const len = delta.length();
        const rod = new T.Mesh(scBondGeo, scBondMat);
        rod.position.copy(a).add(b).multiplyScalar(.5);
        rod.quaternion.setFromUnitVectors(yAxis, delta.clone().normalize());
        rod.scale.set(1, len, 1);
        sidechainGroup.add(rod);
    }

    let sidechainKey='';
    function updateSidechain() {
        const key=real+':'+selectedResidue+':'+choice+':'+displayScale;
        if(key===sidechainKey)return;sidechainKey=key;
        while(sidechainGroup.children.length)sidechainGroup.remove(sidechainGroup.children[0]);
        const sc=sidechainExample();if(!sc)return;
        const coords=sc.atoms.map(a=>new T.Vector3(a.x,a.y,a.z));
        for(const [i,j] of sc.bonds)addScSegment(coords[i],coords[j]);
        sc.atoms.forEach((a,i)=>{const m=new T.Mesh(scSphereGeo,a.element==='O'?scOxygenMat:i<3?mat:scCarbonMat);m.position.copy(coords[i]);sidechainGroup.add(m);});
        scHaloRing.position.copy(coords[0]);scHaloRing.lookAt(coords[3]);sidechainGroup.add(scHaloRing);
    }

    function updateAtomicMeshes() {
        if (!atomDetail || atomicRenderMode === atomicMode) return; atomicRenderMode = atomicMode;
        const size = atomicMode === 'local' ? 1.05 : .78; let n = 0, m = 0;
        for (const a of detailAtoms) {
            if (!visibleAtomic(a)) continue;
            obj.position.set(a.x, a.y, a.z); obj.rotation.set(0, 0, 0);
            obj.scale.setScalar(size * (a.element === 'S' ? 1.25 : 1)); obj.updateMatrix();
            atomDetail.setMatrixAt(n, obj.matrix);
            atomDetail.setColorAt(n++, new T.Color((a.chain === 'B' ? targetElementColors : elementColors)[a.element]));
        }
        atomDetail.count = n; atomDetail.instanceMatrix.needsUpdate = true; if (atomDetail.instanceColor) atomDetail.instanceColor.needsUpdate = true;
        if (bondDetail) {
            for (const [i, j] of detailBonds) {
                const a = detailAtoms[i], b = detailAtoms[j]; if (!visibleAtomic(a) || !visibleAtomic(b)) continue;
                from.set(a.x, a.y, a.z); to.set(b.x, b.y, b.z); delta.subVectors(to, from); const len = delta.length();
                obj.position.copy(from).add(to).multiplyScalar(.5); obj.quaternion.setFromUnitVectors(yAxis, delta.normalize());
                obj.scale.set(.86, len, .86); obj.updateMatrix(); bondDetail.setMatrixAt(m++, obj.matrix);
            }
            bondDetail.count = m; bondDetail.instanceMatrix.needsUpdate = true;
        }
    }

    function rebuildGL() {
        sidechainKey='';
        if(binderSurface){inner.remove(binderSurface);binderSurface.dispose();binderSurface=null;}
        if(binderSurfaceAtoms.length){binderSurface=new T.InstancedMesh(surfaceGeo,surfaceMat,binderSurfaceAtoms.length);binderSurface.frustumCulled=false;const color=new T.Color('#65c9bc');binderSurfaceAtoms.forEach((a,i)=>{obj.position.set(a.x,a.y,a.z);obj.rotation.set(0,0,0);obj.scale.setScalar(a.radius);obj.updateMatrix();binderSurface.setMatrixAt(i,obj.matrix);binderSurface.setColorAt(i,color);});binderSurface.instanceMatrix.needsUpdate=true;binderSurface.instanceColor.needsUpdate=true;inner.add(binderSurface);}
        if (targetSurface) { inner.remove(targetSurface); targetSurface.dispose(); targetSurface = null; }
        if (targetSurfaceAtoms.length) {
            targetSurface = new T.InstancedMesh(surfaceGeo, surfaceMat, targetSurfaceAtoms.length);
            targetSurface.frustumCulled = false;
            const blue = new T.Color('#648498'), site = new T.Color('#e5bc78');
            targetSurfaceAtoms.forEach((a,i)=>{
                obj.position.set(a.x,a.y,a.z); obj.rotation.set(0,0,0); obj.scale.setScalar(a.radius); obj.updateMatrix();
                targetSurface.setMatrixAt(i,obj.matrix); targetSurface.setColorAt(i,a.site?site:blue);
            });
            targetSurface.instanceMatrix.needsUpdate = true; targetSurface.instanceColor.needsUpdate = true;
            inner.add(targetSurface);
        }
        for (const m of [ribbon, targetRibbon, comparisonRibbon]) if (m) { inner.remove(m); m.geometry.dispose(); }
        ribbon = null; targetRibbon = null; comparisonRibbon = null; lastCompare = null;
        for (const m of [atomDetail, bondDetail, devBeams]) if (m) { inner.remove(m); m.dispose(); }
        atomDetail = null; bondDetail = null; devBeams = null; atomicRenderMode = null;
        if (polarLines) { inner.remove(polarLines); polarLines.geometry.dispose(); polarLines.material.dispose(); polarLines = null; }
        if (real) {
            ribbon = new T.Mesh(makeRibbon(T, points, points), ribbonMat); inner.add(ribbon);
            if (targetPoints.length) {
                targetRibbon = new T.Mesh(makeRibbon(T, targetPoints, targetPoints, { helix: '#698da3', sheet: '#52738a', loop: '#415c70' }), targetRibbonMat);
                inner.add(targetRibbon);
            }
            if (detailAtoms.length) {
                atomDetail = new T.InstancedMesh(atomGeo, atomMat, detailAtoms.length);
                atomDetail.frustumCulled = false; inner.add(atomDetail);
                if (detailBonds.length) { bondDetail = new T.InstancedMesh(bondGeo, bondMat, detailBonds.length); bondDetail.frustumCulled = false; inner.add(bondDetail); }
                updateAtomicMeshes();
            }
            if (interfaceContacts.length) {
                const pPos = new Float32Array(interfaceContacts.length * 6);
                interfaceContacts.forEach(([ia, ib], k) => {
                    const a = detailAtoms[ia], b = detailAtoms[ib];
                    pPos[k * 6] = a.x; pPos[k * 6 + 1] = a.y; pPos[k * 6 + 2] = a.z;
                    pPos[k * 6 + 3] = b.x; pPos[k * 6 + 4] = b.y; pPos[k * 6 + 5] = b.z;
                });
                const pGeo = new T.BufferGeometry(); pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
                polarLines = new T.LineSegments(pGeo, new T.LineDashedMaterial({ color: 0xf4cf87, dashSize: .14, gapSize: .10, transparent: true, opacity: .92 }));
                polarLines.computeLineDistances(); polarLines.frustumCulled = false; inner.add(polarLines);
            }
        }
        for (const m of [spheres, backbone, graphRods, graphSignals]) if (m) { inner.remove(m); m.dispose(); }
        for (const m of [compareLine, lines, trails, graphDashed]) if (m) { inner.remove(m); m.geometry.dispose(); m.material.dispose(); }
        backbone = new T.InstancedMesh(rodGeo, rodMat, points.length - 1); backbone.frustumCulled = false; inner.add(backbone);
        const cmpGeo = new T.BufferGeometry(); cmpGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(points.length * 3), 3));
        compareLine = new T.Line(cmpGeo, new T.LineBasicMaterial({ color: 0xe8c186, transparent: true, opacity: .95 })); compareLine.frustumCulled = false; inner.add(compareLine);
        spheres = new T.InstancedMesh(geom, mat, points.length); spheres.frustumCulled = false; inner.add(spheres);
        const lineGeo = new T.BufferGeometry(); lineGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(points.length * 3), 3));
        lines = new T.Line(lineGeo, new T.LineBasicMaterial({ color: 0x7fd4d1, transparent: true, opacity: .75 })); lines.frustumCulled = false; inner.add(lines);
        graphRods = new T.InstancedMesh(graphRodGeo, graphRodMat, Math.max(1, raw.length - 1)); graphRods.frustumCulled = false; graphRods.count = edges.length; inner.add(graphRods);
        graphSignals = new T.InstancedMesh(signalGeo, signalMat, Math.max(1, raw.length - 1)); graphSignals.frustumCulled = false; inner.add(graphSignals);
        const dashedGeo = new T.BufferGeometry(); dashedGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3)); graphDashed = new T.Line(dashedGeo, new T.LineDashedMaterial({ color: 0xb2c1c8, dashSize: .13, gapSize: .12, transparent: true, opacity: .8 })); graphDashed.frustumCulled = false; inner.add(graphDashed);
        devBeams = new T.InstancedMesh(devBeamGeo, devBeamMat, points.length); devBeams.frustumCulled = false; inner.add(devBeams);
        const trailGeo = new T.BufferGeometry(); trailGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(points.length * 6), 3));
        trails = new T.LineSegments(trailGeo, new T.LineBasicMaterial({ color: 0x7fd4d1, transparent: true, opacity: .22 })); trails.frustumCulled = false; inner.add(trails);
        updateSidechain();
    }

    function resize() { if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr); renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix(); }

    function render(g, angle) {
        const portrait = mobileLayout.matches;
        const showTarget = real && !!targetRibbon && (step === 0 || step === 1 || step === 4);
        const shift=step===1&&atomicZoom&&real?atomicCenter:showTarget?complexShift:{x:0,y:0,z:0};inner.position.set(-shift.x,-shift.y,-shift.z);

        const depth = step === 0 ? 1 - ease(local) : 0;
        const mobileDistance = Math.max(30, 8.2 / (Math.tan(camera.fov * Math.PI / 360) * camera.aspect),
            (step === 0 ? 16 : step === 2 ? 17 : 15) * height / Math.max(1, modelSpace));
        const complexBoost = showTarget ? 1.24 : 1;
        const desktopDistance = (step === 2 ? (sideMatrix() ? Math.max(25, 12.4 / (2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect * .39)) : 20.8) : step >= 3 ? 22.8 : 20.4) * complexBoost;
        camera.position.set(0, 0, (step === 1 && real ? (portrait ? (atomicMode === 'local' ? Math.max(25, mobileDistance * .84) : mobileDistance * 1.05) : 24.4) : (portrait ? (step === 2 ? Math.max(23, mobileDistance * .76) : mobileDistance * complexBoost) : desktopDistance)) + depth * 3.0);
        if (!portrait && (shortScreen.matches || width < 1040)) {
            // Keep the model in the right column on narrow landscape displays.
            camera.position.z = Math.max(camera.position.z, (showTarget ? 13 : 9) * height / width * 3.8);
        }
        if(step===1&&atomicZoom&&real)camera.position.z*=.68;
        if(portrait&&step===3)camera.position.z*=.84;
        camera.lookAt(0, 0, 0);
        camera.setViewOffset(
            width, height,
            portrait ? 0 : step === 2 && sideMatrix() ? -Math.round(width * .01) : -Math.round(width * (step >= 3 ? .20 : .17)),
            portrait ? Math.round(height / 2 - modelY) : Math.round(height * (step >= 3 ? .055 : .035)),
            width, height
        );
        group.rotation.y = angle;
        group.rotation.x = step === 2 ? graphPitch : step === 1 && real ? .10 : .20 + .10 * Math.sin(progress * Math.PI);
        key.color.set(step === 1 ? 0xf1f6ff : 0xfff1dc); rim.intensity = step === 1 ? 1.35 : 2.4;

        if (targetRibbon) {
            targetRibbon.visible = showTarget && !(step === 0 && targetSurface);
            targetRibbonMat.opacity = step === 1 ? (atomicMode === 'local' ? .38 : .26) : step === 0 ? .34 : .26;
        }
        if (targetSurface) targetSurface.visible = step === 0 && real;
        stage.dataset.targetSurfaceVisible = String(!!targetSurface && targetSurface.visible);
        if(binderSurface)binderSurface.visible=step===0&&real&&fitMode;
        dust.visible = step === 0 && !g.siteOnly && !fitMode;
        dustMat.opacity = .48 * (1 - g.u * .75);
        trails.visible = step === 0 && !g.siteOnly && !fitMode && g.u < .92;
        if (trails.visible) {
            g.coords.forEach((p, i) => {
                const t0 = noise[i];
                trails.geometry.attributes.position.setXYZ(i * 2, p.x, p.y, p.z);
                trails.geometry.attributes.position.setXYZ(i * 2 + 1, p.x + (points[i].x - t0.x) * .16, p.y + (points[i].y - t0.y) * .16, p.z + (points[i].z - t0.z) * .16);
            });
            trails.geometry.attributes.position.needsUpdate = true;
            trails.material.opacity = .18 + .22 * Math.sin(g.u * Math.PI);
        }
        g.coords.forEach((p, i) => {
            obj.position.set(p.x, p.y, p.z); obj.rotation.set(0, 0, 0);
            obj.scale.setScalar(step === 2 ? (graphModel && i === graphFocus ? 2.8 : graphModel && i === graphPair ? 2.2 : graphNeighbors.has(i) ? 1.65 : .92) : step === 3 ? (i === selectedResidue ? 2.75 : graphNeighbors.has(i) ? 1.65 : 1.15) : .88 + g.u * .72);
            obj.updateMatrix();
            spheres.setMatrixAt(i, obj.matrix);
            spheres.setColorAt(i, step === 2 ? (graphModel && i === graphFocus ? graphIvory : graphModel && i === graphPair ? graphIvory : graphNeighbors.has(i) ? graphGold : graphMuted) : step === 3 ? (i === selectedResidue ? graphIvory : graphNeighbors.has(i) ? gold : teal) : teal);
            lines.geometry.attributes.position.setXYZ(i, p.x, p.y, p.z);
        });
        spheres.visible = !g.siteOnly && !(step===0&&fitMode) && !(real && (step === 1 || step === 4) && g.ribbon > .94);
        spheres.instanceMatrix.needsUpdate = true;
        spheres.instanceColor.needsUpdate = true;
        lines.geometry.attributes.position.needsUpdate = true;
        lines.visible = g.u > .12 && !(step===0&&fitMode) && step < 2 && !(step === 1 && real && g.ribbon > .94);
        lines.material.opacity = Math.pow(g.u, 1.6) * .86;
        backbone.visible = step >= 1 && (!real || g.ribbon < .15 || step === 3);
        if (ribbon) { ribbon.visible = (step === 1 || step === 2 || step === 4) && g.ribbon > .02; ribbonMat.opacity = step === 1 ? g.ribbon * (atomicMode === 'all' ? .18 : .40) : step === 2 ? (.14 + .24 * (1 - graphTransition)) : g.ribbon; ribbonMat.depthWrite = step !== 1 && step !== 2 && g.ribbon > .85; }
        const showDetail = step === 1 && g.ribbon > .94 || step === 2 && graphFromAtoms && graphTransition < 1;
        atomMat.transparent = step === 2; bondMat.transparent = step === 2; atomMat.opacity = step === 2 ? 1 - graphTransition : 1; bondMat.opacity = atomMat.opacity; atomMat.depthWrite = step !== 2; bondMat.depthWrite = step !== 2;
        if (atomDetail) { if (showDetail) updateAtomicMeshes(); atomDetail.visible = showDetail; }
        if (bondDetail) bondDetail.visible = showDetail;
        if (polarLines) polarLines.visible = step === 1 && g.ribbon > .94 && atomicMode === 'local';
        sidechainGroup.visible = step === 3 && real;
        const ribbonState = String(!!ribbon && ribbon.visible);
        if (stage.dataset.ribbonVisible !== ribbonState) stage.dataset.ribbonVisible = ribbonState;
        for (let i = 1; i < g.coords.length; i++) {
            const a = g.coords[i - 1], b = g.coords[i];
            from.set(a.x, a.y, a.z); to.set(b.x, b.y, b.z); delta.subVectors(to, from);
            const len = delta.length();
            obj.position.copy(from).add(to).multiplyScalar(.5);
            obj.quaternion.setFromUnitVectors(yAxis, delta.normalize());
            obj.scale.set(1, len, 1); obj.updateMatrix();
            backbone.setMatrixAt(i - 1, obj.matrix);
        }
        backbone.instanceMatrix.needsUpdate = true;
        compareLine.visible = step === 4 && !real;
        if (step === 4 && real && lastCompare !== compare) {
            if (comparisonRibbon) { inner.remove(comparisonRibbon); comparisonRibbon.geometry.dispose(); }
            comparisonRibbon = new T.Mesh(makeRibbon(T, comparisonPoints(points), points), comparisonMat);
            inner.add(comparisonRibbon); lastCompare = compare;
        }
        if (comparisonRibbon) comparisonRibbon.visible = step === 4;
        if (devBeams) {
            devBeams.visible = step === 4 && real;
            if (devBeams.visible) {
                const cmp = comparisonPoints(g.coords);
                devBeamMat.color.set(compare === 'different' ? 0xf27366 : 0x6fe3bd);
                devBeamMat.opacity = compare === 'different' ? .84 : .46;
                for (let i = 0; i < g.coords.length; i++) {
                    const a = g.coords[i], b = cmp[i];
                    from.set(a.x, a.y, a.z); to.set(b.x, b.y, b.z); delta.subVectors(to, from);
                    const len = delta.length();
                    if (len > .04) {
                        obj.position.copy(from).add(to).multiplyScalar(.5);
                        obj.quaternion.setFromUnitVectors(yAxis, delta.normalize());
                        obj.scale.set(i===evalResidue?3:1, len, i===evalResidue?3:1);
                    } else obj.scale.set(0, 0, 0);
                    obj.updateMatrix();
                    devBeams.setMatrixAt(i, obj.matrix);
                }
                devBeams.instanceMatrix.needsUpdate = true;
            }
        }
        if (step === 4 && !real) {
            comparisonPoints(g.coords).forEach((v, i) => compareLine.geometry.attributes.position.setXYZ(i, v.x, v.y, v.z));
            compareLine.geometry.attributes.position.needsUpdate = true;
        }
        graphRods.visible = step === 2 && !!graphModel; graphRods.count = edges.length;
        graphSignals.visible = graphRods.visible && graphMessage; graphSignals.count = edges.length;
        graphDashed.visible = graphRods.visible && graphPair !== graphFocus && !graphNeighbors.has(graphPair);
        if (graphDashed.visible) { const a = g.coords[graphFocus], b = g.coords[graphPair], attr = graphDashed.geometry.attributes.position; attr.setXYZ(0, a.x, a.y, a.z); attr.setXYZ(1, b.x, b.y, b.z); attr.needsUpdate = true; graphDashed.computeLineDistances(); }
        if (graphRods.visible) {
            edges.forEach(([i, j], k) => {
                const a = g.coords[i], b = g.coords[j];
                from.set(a.x, a.y, a.z); to.set(b.x, b.y, b.z); delta.subVectors(to, from);
                const len = delta.length(); obj.position.copy(from).add(to).multiplyScalar(.5);
                obj.quaternion.setFromUnitVectors(yAxis, delta.normalize());
                const weight = (j === graphPair ? 1.55 : .84) * Math.max(.02, graphTransition);
                obj.scale.set(weight, len, weight); obj.updateMatrix();
                graphRods.setMatrixAt(k, obj.matrix); graphRods.setColorAt(k, j === graphPair ? graphIvory : graphGold);
                if (graphMessage) { const phase=signalProgress(k);obj.position.set(b.x + (a.x - b.x) * phase, b.y + (a.y - b.y) * phase, b.z + (a.z - b.z) * phase); obj.rotation.set(0, 0, 0); obj.scale.setScalar(1); obj.updateMatrix(); graphSignals.setMatrixAt(k, obj.matrix); }
            });
            graphRods.instanceMatrix.needsUpdate = true; if (graphRods.instanceColor) graphRods.instanceColor.needsUpdate = true; if (graphMessage) graphSignals.instanceMatrix.needsUpdate = true;
        }
        focusHalo.visible=(step===2&&graphMessage&&!!graphModel)||(step===4&&real);if(focusHalo.visible){const f=points[step===2?graphFocus:evalResidue];focusHalo.position.set(f.x,f.y,f.z);focusHalo.quaternion.copy(group.quaternion).invert();focusHalo.scale.setScalar(step===2?1+graphArrival()*.6:1);}
        if (step === 2) { inner.updateWorldMatrix(true, false); camera.updateMatrixWorld(true); graphLabelPositions(p => { projected.set(p.x, p.y, p.z).applyMatrix4(inner.matrixWorld).project(camera); return { x: (projected.x + 1) * width / 2, y: (1 - projected.y) * height / 2, z: projected.z }; }); }
        renderer.render(scene, camera);
    }

    function dispose() {
        scene.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
        surfaceGeo.dispose(); surfaceMat.dispose(); glowTex.dispose(); envRT.dispose(); renderer.dispose(); webgl.replaceChildren();
    }
    renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); dispose(); gl = null; stage.classList.remove('design-gl'); schedule(); }, { once: true });
    rebuildGL(); resize(); return { draw: render, rebuild: rebuildGL, resize, dispose, updateSidechain };
}

const residueNames = { A: 'Ala', R: 'Arg', N: 'Asn', D: 'Asp', C: 'Cys', Q: 'Gln', E: 'Glu', G: 'Gly', H: 'His', I: 'Ile', L: 'Leu', K: 'Lys', M: 'Met', F: 'Phe', P: 'Pro', S: 'Ser', T: 'Thr', W: 'Trp', Y: 'Tyr', V: 'Val' };
function residueLabel(i) { return (residueNames[raw[i]?.aa] || '?') + (raw[i]?.resseq ?? (i + 1)); }
function renderGraphUI(pair) {
    by('designGraphPairTitle').textContent = residueLabel(graphFocus) + ' — ' + residueLabel(graphPair);
    by('designGraphFocusLabel').textContent = residueLabel(graphFocus).toUpperCase();
    by('designGraphPairLabel').textContent = residueLabel(graphPair).toUpperCase();
    by('designGraphRank').textContent = pair.self ? '同じ残基' : pair.isNeighbor ? '近い順に' + pair.rank + '番目（近傍内）' : '近い順に' + pair.rank + '番目（近傍外）';
    by('designGraphKValue').textContent = String(graphK); by('designGraphK').value = String(graphK);
    for (const [id, selected] of [['designGraphFocusSelect', graphFocus], ['designGraphPairSelect', graphPair]]) {
        const select = by(id);
        if (select.options.length !== raw.length) { select.replaceChildren(...raw.map((_, i) => new Option(residueLabel(i), String(i)))); }
        select.value = String(selected);
    }
    const track = by('designGraphSequence');
    if (track.children.length !== raw.length) { track.replaceChildren(...raw.map((r, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = r.aa; b.dataset.residue = String(i); b.title = residueLabel(i); b.setAttribute('aria-label', '注目する残基を' + residueLabel(i) + 'に変更'); b.addEventListener('click', () => selectGraph(i)); return b; })); }
    [...track.children].forEach((b, i) => { b.tabIndex = i === graphFocus ? 0 : -1; b.classList.toggle('near', graphNeighbors.has(i)); b.classList.toggle('pair', i === graphPair); b.setAttribute('aria-pressed', String(i === graphFocus)); });
    by('designMatrixReadout').textContent = residueLabel(graphFocus) + ' → ' + residueLabel(graphPair) + ' · ' + pair.distance.toFixed(2) + ' Å · ' + (pair.self ? '同じ残基' : pair.isNeighbor ? '近傍内' : '近傍外');
    for (const b of stage.querySelectorAll('[data-matrix-mode]')) b.setAttribute('aria-pressed', String(b.dataset.matrixMode === graphMode));
    by('designMatrixLegend').textContent = graphMode === 'adj' ? '近傍内は1（青緑・金）、近傍外は0（暗色）、同じ残基は灰色' : 'Cα間距離（0〜24 Å以上）　明るいほど近い';
    drawMatrix(); if (by('designGraphDetail').open) renderAtomDetail();
}
function selectGraph(i, j = null) {
    if (!graphGeometry || !Number.isInteger(i) || i < 0 || i >= raw.length) return;
    graphFocus = i; graphPair = j === null ? graphGeometry.rankings[i][Math.min(6, graphK - 1)] : Math.max(0, Math.min(raw.length - 1, j));
    updateGraphStudy(false);
    updateSequence();
    // A different control label can wrap and change the portrait camera's space.
    // Use the new bounds on the first draw, before ResizeObserver runs.
    if (step === 2) measureNav();
    else schedule();
}
const matrixPanel = by('designGraphMatrix');
const matrixViewport = by('designMatrixViewport');
const matrixZoom = by('designMatrixZoom');
function setMatrixOpen(open) {
    graphFrameKey = '';
    graphMatrixOpen = open;
    delete stage.dataset.graphLayout;
    stage.classList.toggle('graph-matrix-open', open);
    by('designGraphMatrixOpen').setAttribute('aria-expanded', String(open));
    if (open) {
        if (matrixLayout.matches) matrixPanel.show();
        else matrixPanel.showModal();
        matrixPanel.scrollTop = 0;
        drawMatrix();
        matrixCanvas.focus({ preventScroll: true });
    } else {
        if (matrixPanel.open) matrixPanel.close();
        matrixViewport.classList.remove('zoomed');
        if (matrixCanvas.width !== 640) matrixCanvas.width = matrixCanvas.height = 640;
        matrixZoom.setAttribute('aria-pressed', 'false');
        matrixZoom.textContent = '行列を拡大';
    }
    schedule();
}
function centerCell() {
    if (!matrixViewport.classList.contains('zoomed')) return;
    const side = matrixCanvas.clientWidth;
    const axis = i => (matrixOrigin + (i + .5) * matrixSpan / raw.length) * side / 320;
    matrixViewport.scrollLeft = axis(graphPair) - matrixViewport.clientWidth / 2;
    matrixViewport.scrollTop = axis(graphFocus) - matrixViewport.clientHeight / 2;
}
matrixZoom.addEventListener('click', () => {
    const zoomed = matrixViewport.classList.toggle('zoomed');
    matrixCanvas.width = matrixCanvas.height = zoomed ? 1760 : 640;
    drawMatrix();
    matrixZoom.textContent = zoomed ? '全体を表示' : '行列を拡大';
    matrixZoom.setAttribute('aria-pressed', String(zoomed));
    centerCell();
});
matrixPanel.addEventListener('cancel', event => {
    event.preventDefault();
    closeGraphMatrix();
});
by('designGraphSequence').addEventListener('keydown', event => {
    const next = { ArrowLeft: graphFocus - 1, ArrowRight: graphFocus + 1, Home: 0, End: raw.length - 1 }[event.key];
    if (!Number.isInteger(next)) return;
    event.preventDefault();
    const button = event.currentTarget.children[next];
    if (!button) return;
    selectGraph(next);
    button.focus({ preventScroll: true });
    const box = button.getBoundingClientRect(), panel = matrixPanel.getBoundingClientRect();
    if (box.bottom > panel.bottom || box.top < panel.top) matrixPanel.scrollTop += box.top - panel.top - 52;
    centerCell();
});
by('designGraphExplore').addEventListener('toggle', event => {
    const panel = by('designGraphPanel');
    panel.scrollTop = event.target.open ? panel.scrollHeight : 0;
    graphFrameKey = '';
    schedule();
});
const matrixCanvas = by('designMatrixCanvas'), matrixContext = matrixCanvas.getContext('2d');
const matrixOrigin = 30, matrixSpan = 276;
function drawMatrix() {
    if (!graphModel || !matrixContext) return;
    const ctx = matrixContext, n = graphModel.size, cell = matrixSpan / n;
    ctx.setTransform(matrixCanvas.width / 320, 0, 0, matrixCanvas.height / 320, 0, 0);
    ctx.clearRect(0, 0, 320, 320); ctx.fillStyle = '#10232e'; ctx.fillRect(matrixOrigin, matrixOrigin, matrixSpan, matrixSpan);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const active = graphModel.adjacency[i][j] === 1, d = graphGeometry.distances[i][j];
        if (graphMode === 'adj') ctx.fillStyle = i === j ? '#566a74' : active ? (i === graphFocus ? '#e5bc7e' : '#568a92') : '#1b303b';
        else { const t = Math.max(0, 1 - d / 24); ctx.fillStyle = 'rgb(' + Math.round(23 + 155 * t) + ',' + Math.round(43 + 173 * t) + ',' + Math.round(55 + 161 * t) + ')'; }
        ctx.fillRect(matrixOrigin + j * cell, matrixOrigin + i * cell, Math.max(1, cell - .35), Math.max(1, cell - .35));
    }
    ctx.font = '9px monospace'; ctx.fillStyle = '#a4bbc2'; ctx.textAlign = 'center';
    for (const i of [0, 14, 29, 44, n - 1]) { ctx.fillText(String(i + 1), matrixOrigin + (i + .5) * cell, 22); ctx.fillText(String(i + 1), 15, matrixOrigin + (i + .8) * cell); }
    ctx.strokeStyle = '#e6be81'; ctx.lineWidth = 1.2; ctx.strokeRect(matrixOrigin - .5, matrixOrigin + graphFocus * cell - .5, matrixSpan + 1, cell + 1);
    ctx.strokeStyle = '#fff1cc'; ctx.lineWidth = 1.8; ctx.strokeRect(matrixOrigin + graphPair * cell - .5, matrixOrigin + graphFocus * cell - .5, cell + 1, cell + 1);
    ctx.fillStyle = '#b1c4c9'; ctx.fillText('列 j →', 170, 316); ctx.fillText('i ↓', 12, 12);
    matrixCanvas.dataset.focus = String(raw[graphFocus].resseq); matrixCanvas.dataset.pair = String(raw[graphPair].resseq); matrixCanvas.dataset.mode = graphMode;
    matrixCanvas.setAttribute('aria-label', '残基間の行列。選択中のペアは' + residueLabel(graphFocus) + 'と' + residueLabel(graphPair) + 'です。矢印キーで変更できます。');
}
matrixCanvas.addEventListener('click', e => { if (!graphModel) return; const r = matrixCanvas.getBoundingClientRect(), x = (e.clientX - r.left) * 320 / r.width, y = (e.clientY - r.top) * 320 / r.height, j = Math.floor((x - matrixOrigin) * graphModel.size / matrixSpan), i = Math.floor((y - matrixOrigin) * graphModel.size / matrixSpan); if (i >= 0 && j >= 0 && i < graphModel.size && j < graphModel.size) selectGraph(i, j); });
matrixCanvas.addEventListener('keydown', e => { const delta = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]; if (!delta || !graphModel) return; e.preventDefault(); selectGraph(Math.max(0, Math.min(raw.length - 1, graphFocus + delta[0])), Math.max(0, Math.min(raw.length - 1, graphPair + delta[1]))); centerCell(); });
by('designGraphFocusSelect').addEventListener('change', e => selectGraph(Number(e.target.value)));
by('designGraphPairSelect').addEventListener('change', e => selectGraph(graphFocus, Number(e.target.value)));
by('designGraphK').addEventListener('input', e => { graphK = Number(e.target.value); updateGraphStudy(false); schedule(); });
for (const b of stage.querySelectorAll('[data-matrix-mode]')) b.addEventListener('click', () => { graphMode = b.dataset.matrixMode; updateGraphStudy(false); });
by('designGraphMatrixOpen').addEventListener('click', () => setMatrixOpen(!graphMatrixOpen));
function closeGraphMatrix() {
    const wasModal = matrixPanel.matches(':modal');
    setMatrixOpen(false);
    // Restoring focus to an offscreen control must not scroll into the next scene.
    if (wasModal && !shortScreen.matches && step === 2) jump(2);
    by('designGraphMatrixOpen').focus({ preventScroll: true });
}
by('designGraphMatrixClose').addEventListener('click', closeGraphMatrix);
by('designGraphMatrix').addEventListener('keydown', e => { if (e.key === 'Escape' && graphMatrixOpen) { e.preventDefault(); closeGraphMatrix(); } });
by('designGraphMessage').addEventListener('click', () => { graphMessage = !graphMessage; by('designGraphMessage').setAttribute('aria-pressed', String(graphMessage)); by('designGraphMessageNote').hidden = !graphMessage; schedule(); });
by('designGraphReset').addEventListener('click', () => { graphK = DEFAULT_K; graphMode = 'adj'; graphAngle = graphInitialAngle; graphPitch = .20; graphMessage = false; by('designGraphMessage').setAttribute('aria-pressed', 'false'); by('designGraphMessageNote').hidden = true; selectGraph(DEFAULT_FOCUS, DEFAULT_PAIR); });
let drag = null;
const hit = by('designGraphHit');
hit.addEventListener('keydown', e => {
    const angle = { ArrowLeft: graphAngle - Math.PI / 18, ArrowRight: graphAngle + Math.PI / 18, Home: -Math.PI, End: Math.PI }[e.key];
    if (angle === undefined) return;
    e.preventDefault();
    stopAutoplay();
    graphAngle = angle;
    schedule();
});
hit.addEventListener('pointerdown', e => { if (!graphModel || e.button !== 0) return; drag = { x: e.clientX, y: e.clientY, angle: graphAngle, pitch: graphPitch, moved: false }; hit.setPointerCapture(e.pointerId); });
hit.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 6) drag.moved = true; if (drag.moved) { graphAngle = drag.angle + dx * .009; graphPitch = Math.max(-1.2, Math.min(1.2, drag.pitch + dy * .006)); schedule(); } });
hit.addEventListener('pointercancel', () => { drag = null; });
hit.addEventListener('pointerup', e => { if (!drag) return; const moved = drag.moved; drag = null; if (moved) return; const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let nearest = -1, best = Infinity; graphProjected.forEach((p, i) => { const d = Math.hypot(x - p.x, y - p.y); if (d < best) { best = d; nearest = i; } }); if (best < 22) selectGraph(nearest); });
const atomNames = ['N', 'Cα', 'C', 'O', 'Cβ*'];
function renderAtomDetail() {
    const host = by('designGraphAtomTable'), values = geometryModule?.pairAtomDistances(raw[graphFocus], raw[graphPair]); host.replaceChildren();
    by('designGraphRbf').replaceChildren(); by('designGraphRbfLabel').textContent = '';
    if (!values) { host.textContent = '主鎖の原子が足りないため、距離を計算できません。'; return; }
    const table = document.createElement('table'), head = table.createTHead().insertRow(); head.append(document.createElement('th'));
    for (const label of atomNames) { const th = document.createElement('th'); th.textContent = label; th.scope = 'col'; head.append(th); }
    const body = table.createTBody();
    values.forEach((row, i) => { const tr = body.insertRow(), th = document.createElement('th'); th.textContent = atomNames[i]; th.scope = 'row'; tr.append(th); row.forEach((d, j) => { const td = tr.insertCell(), b = document.createElement('button'); b.type = 'button'; b.textContent = d.toFixed(2); b.style.setProperty('--distance-shade', String(Math.max(.06, 1 - d / 24))); b.setAttribute('aria-label', atomNames[i] + 'から' + atomNames[j] + 'まで' + d.toFixed(2) + ' Å'); b.addEventListener('click', () => showRbf(i, j, d)); td.append(b); }); });
    host.append(table); showRbf(1, 1, values[1][1]);
}
function showRbf(i, j, d) {
    by('designGraphRbfLabel').textContent = residueLabel(graphFocus) + ' ' + atomNames[i] + ' — ' + residueLabel(graphPair) + ' ' + atomNames[j] + '　距離' + d.toFixed(2) + ' Å（RBF特徴量）';
    by('designGraphRbf').replaceChildren(...geometryModule.distanceRbf(d).map(r => { const el = document.createElement('span'); el.style.setProperty('--rbf', String(r.value)); el.title = '中心' + r.center.toFixed(2) + ' Å、値' + r.value.toFixed(4); el.setAttribute('aria-label', el.title); return el; }));
}
by('designGraphDetailOpen').addEventListener('click', () => { renderAtomDetail(); by('designGraphDetail').showModal(); });
by('designGraphDetailClose').addEventListener('click', () => by('designGraphDetail').close());

updateEvalSummary();
rebuild(); dimensions(); updateScroll();
if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(measureNav);
    observer.observe(stage.querySelector('.design-bottom'));
    observer.observe(stage.querySelector('.design-copy'));
    for (const panel of stage.querySelectorAll('.design-atomic-panel, .design-graph-panel, .design-sequence, .design-evaluate')) observer.observe(panel);
    new ResizeObserver(() => {
        if (Math.abs(stage.clientHeight - height) > 1 || Math.abs(stage.clientWidth - width) > 1) dimensions();
    }).observe(stage);
}
window.addEventListener('scroll', updateScroll, { passive: true });
window.addEventListener('resize', () => {
    const keepStep = inJourney && step >= 0;
    if (graphMatrixOpen && matrixPanel.matches(':modal') === matrixLayout.matches) closeGraphMatrix();
    dimensions();
    if (keepStep) jump(step);
    else updateScroll();
}, { passive: true });
if (sceneFromHash() >= 0) followScene();
if ('IntersectionObserver' in window) new IntersectionObserver(entries => { visible = entries[0].isIntersecting; if (visible) schedule(); else { if (autoplay) stopAutoplay(); if (raf) { cancelAnimationFrame(raf); raf = 0; } } }, { threshold: .01 }).observe(stage);
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (autoplay) stopAutoplay(); if (raf) { cancelAnimationFrame(raf); raf = 0; } } else schedule(); });
motion.addEventListener?.('change', () => { if (motion.matches && autoplay) stopAutoplay(); updateSequence(); schedule(); });
// Attach controls immediately. Delay the large dependencies, including on small screens.
whenApproaching(journey, () => sceneFromHash() >= 0, () => {
    Promise.all([loadReference(), import('./design/geometry.mjs').catch(() => null)])
        .then(([parsed, module]) => {
            geometryModule = module;
            raw = parsed.binder; targetRaw = parsed.target; real = true;
            stage.dataset.secondaryCount = String(raw.filter(p => p.ss !== 'loop').length);
            stage.dataset.designSource = '8ZNL';
            by('designDataStatus').textContent = '参照：PDB 8ZNL（実験構造）';
            if (!autoplay && step === 0 && local < .02) step0IntroStart = null;
            rebuild(); schedule();
        })
        .catch(() => {
            stage.dataset.designSource = 'schematic';
            by('designDataStatus').textContent = '参照構造がないため模式図を表示中';
            updateGraphStudy(); schedule();
        });
    import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js').then(T => { try { gl = initGL(T); schedule(); } catch { webgl.replaceChildren(); } }).catch(() => { });
});
