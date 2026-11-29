export function makeDefaultData() {
  return {
    notes: "",
    noteHistory: [],
    logs: [],
    sessions: [],
    tasks: [],
    timerState: null,
    focusMin: 25,
    breakMin: 5,
    longBreakMin: 15,
    theme: "dark",
    effects: "full",
    wallpaper: "classic",
    cursorType: "pixel",
    rockPets: 0,
    rockName: "",
    rockDialogue: null,
    focusLabel: "",
    calcTape: [],
    weekGoal: 0,
    samplesInstalled: false,
    views: { filesSort: "name", taskShow: "all", taskSort: "newest" },
    runHistory: [],
    showTips: true,
    tipIndex: 0,
    sounds: true,
    mineBest: 0,
    mineBests: { intermediate: 0, expert: 0 },
    mineLevel: "beginner",
    mineCustom: [12, 12, 20],
    paintImage: "",
    events: [],
    screensaver: true,
    saverStyle: "logo",
    saverWait: 3,
    wallpaperFit: "stretch",
    deskColor: "#3a6ea5",
    fontSize: "normal",
    iconSize: "normal",
    showClock: true,
    showQuickLaunch: true,
    showIcons: true,
    autoHideTaskbar: false,
    brightness: 100,
    contrast: 100,
    clock24: false,
    windows: [],
    recycle: [],
    files: [],
    iconOrder: [],
    iconPositions: {},
    iconNames: {},
    deskFolders: [],
    iconGrid: true,
    launches: {},
    startPins: ["notes", "checklist"],
    quickLaunch: ["notes", "files"],
    recentFiles: [],
    recentChars: "",
    volume: 50,
    dragContents: true,
    transitions: true,
    notesWrap: true,
    notesFont: "sans",
    notesSize: 12,
  };
}

/** Estimate reading time at 200 words/minute; an empty note takes zero minutes. */
export function noteReadingMinutes(value, wordsPerMinute = 200) {
  if (!Number.isFinite(wordsPerMinute) || wordsPerMinute <= 0) throw new RangeError("Use a positive reading speed.");
  return Math.ceil(noteStats(value).words / wordsPerMinute);
}

export function noteStats(value) {
  const text = String(value ?? "");
  const words = text.trim() ? text.trim().split(/\s+/u).length : 0;
  const normalized = text.replace(/\r\n?/g, "\n");
  return { words, characters: [...text].length, lines: normalized ? normalized.split("\n").length : 0 };
}

const MAX_NOTE_REVISIONS = 20;
const MAX_NOTE_REVISION_CHARACTERS = 100_000;
const MAX_NOTE_HISTORY_CHARACTERS = 500_000;

function limitNoteHistory(revisions) {
  const limited = [];
  let characters = 0;
  for (const revision of revisions) {
    if (limited.length === MAX_NOTE_REVISIONS) break;
    if (!revision || typeof revision.text !== "string") continue;
    if (revision.text.length > MAX_NOTE_REVISION_CHARACTERS) continue;
    if (limited[limited.length - 1]?.text === revision.text) continue;
    if (characters + revision.text.length > MAX_NOTE_HISTORY_CHARACTERS) continue;
    limited.push(revision);
    characters += revision.text.length;
  }
  return limited;
}

export function appendNoteRevision(history, text, at = new Date().toISOString(), id = `${Date.now()}-${Math.random().toString(16).slice(2)}`) {
  const previous = Array.isArray(history) ? history : [];
  const content = String(text ?? "");
  if (!content.trim() || content.length > MAX_NOTE_REVISION_CHARACTERS || previous[0]?.text === content) return limitNoteHistory(previous);
  const revision = { id, text: content, at, ...noteStats(content) };
  return limitNoteHistory([revision, ...previous]);
}

export function restoreNoteRevision(history, currentText, revisionId, at = new Date().toISOString(), id = `${Date.now()}-${Math.random().toString(16).slice(2)}`) {
  const previous = Array.isArray(history) ? history : [];
  const revision = previous.find((candidate) => candidate?.id === revisionId && typeof candidate.text === "string");
  const current = String(currentText ?? "");
  if (!revision) return { ok: false, reason: "missing", text: current, history: limitNoteHistory(previous) };
  const nextHistory = appendNoteRevision(previous, current, at, id);
  const needsSnapshot = current.trim() && current !== revision.text;
  if (needsSnapshot && nextHistory[0]?.text !== current) {
    return { ok: false, reason: "current-too-large", text: current, history: limitNoteHistory(previous) };
  }
  return { ok: true, reason: null, text: revision.text, history: nextHistory };
}

export function clampNumber(value, minimum, maximum, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(maximum, Math.max(minimum, Math.round(number)));
}
export function cursorSurfaceMatrix(x, y, width, height, strength = 0) { if (!strength || width <= 0 || height <= 0) return [1, 0, 0, 1]; const nx = x / width * 2 - 1; const ny = y / height * 2 - 1; const a = 1 + strength * (3 * nx * nx + ny * ny) / 2; const b = strength * nx * ny * height / width; const c = strength * nx * ny * width / height; const d = 1 + strength * (nx * nx + 3 * ny * ny) / 2; const determinant = a * d - b * c; return [d / determinant, -b / determinant, -c / determinant, a / determinant]; }

export function calculateExpression(value) {
  const expression = String(value ?? "").trim();
  if (!expression || expression.length > 120 || !/^[\d\s()+\-*/%.]+$/.test(expression)) return { ok: false, error: "Use numbers and + - * / % ( )." };
  try {
    const result = Function('"use strict"; return (' + expression + ")")();
    if (typeof result !== "number" || !Number.isFinite(result)) return { ok: false, error: "That calculation has no finite result." };
    return { ok: true, value: Math.round((result + Number.EPSILON) * 1e12) / 1e12 };
  } catch {
    return { ok: false, error: "Check the expression and try again." };
  }
}
export function normalizeTags(value) {
  const input = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : [];
  const unique = new Set();
  const folded = new Set();
  for (const tag of input) {
    const clean = String(tag).trim().replace(/\s+/g, " ").slice(0, 24);
    if (clean && !folded.has(clean.toLocaleLowerCase())) { unique.add(clean); folded.add(clean.toLocaleLowerCase()); }
    if (unique.size === 8) break;
  }
  return [...unique];
}

export function extractNoteHeadings(value) {
  const lines = String(value ?? "").split("\n");
  const headings = [];
  let offset = 0;
  let codeFence = null;
  lines.forEach((line, index) => {
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      const marker = fence[1][0];
      if (!codeFence) codeFence = { marker, length: fence[1].length };
      else if (marker === codeFence.marker && fence[1].length >= codeFence.length && !fence[2].trim()) codeFence = null;
      offset += line.length + 1;
      return;
    }
    const match = codeFence ? null : line.match(/^ {0,3}(#{1,6})\s+(.+?)\s*$/);
    if (match) {
      const title = match[2].replace(/\s+#+\s*$/, "").trim();
      if (title) {
        const contentStart = line.indexOf(match[2], match[1].length);
        headings.push({ level: match[1].length, title, line: index + 1, start: offset, end: offset + line.length, contentStart: offset + contentStart });
      }
    }
    offset += line.length + 1;
  });
  return headings;
}

export function validateLogEntry({ hours, description, project = "", tags = "", existingHours = null }) {
  const numericHours = Number(hours);
  const cleanDescription = String(description || "").trim();
  const cleanProject = String(project || "").trim().slice(0, 48);
  const cleanTags = normalizeTags(tags);
  const quarterHourSteps = numericHours * 4;
  const hasExistingHours = existingHours !== null && existingHours !== undefined && existingHours !== "";
  const previousHours = Number(existingHours);
  const retainingLegacyHours = hasExistingHours && Number.isFinite(previousHours) && previousHours > 0 && numericHours === previousHours;
  if (!Number.isFinite(numericHours) || ((numericHours < 0.25 || numericHours > 24 || Math.abs(quarterHourSteps - Math.round(quarterHourSteps)) > 1e-8) && !retainingLegacyHours)) {
    return { ok: false, error: "Hours must be from 0.25 to 24 in 0.25-hour steps." };
  }
  if (!cleanDescription || cleanDescription.length > 240) {
    return { ok: false, error: "Add a description of up to 240 characters." };
  }
  return { ok: true, value: { h: numericHours, text: cleanDescription, project: cleanProject, tags: cleanTags } };
}

export function filterLogs(logs, { query = "", days = 0, now = Date.now() } = {}) {
  const list = Array.isArray(logs) ? logs : [];
  const needle = String(query).trim().toLocaleLowerCase();
  const cutoff = Number(days) > 0 ? now - Number(days) * 24 * 60 * 60 * 1000 : 0;
  if (!needle && !cutoff) return list.slice();
  return list.filter((entry) => {
    if (!entry || typeof entry !== "object") return false;
    const timestamp = new Date(entry.at).getTime();
    if (cutoff && (!Number.isFinite(timestamp) || timestamp < cutoff)) return false;
    if (!needle) return true;
    const searchable = [entry.text, entry.h, entry.project || "", ...normalizeTags(entry.tags), entry.at].join(" ").toLocaleLowerCase();
    if (searchable.includes(needle)) return true;
    return (searchable + " " + (Number.isFinite(timestamp) ? new Date(timestamp).toLocaleString() : entry.at).toLocaleLowerCase()).includes(needle);
  });
}

export function restoreTimerState(savedTimer, focusMinutes, now = Date.now()) {
  const hasEndAt = savedTimer?.endAt !== null && savedTimer?.endAt !== undefined && Number.isFinite(Number(savedTimer.endAt));
  const running = Boolean(savedTimer?.running && hasEndAt && !savedTimer?.finished);
  const remaining = running
    ? Math.max(0, Math.ceil((Number(savedTimer.endAt) - now) / 1000))
    : Number(savedTimer?.secondsLeft);
  return {
    mode: ["focus", "break"].includes(savedTimer?.mode) ? savedTimer.mode : "focus",
    secondsLeft: Number.isFinite(remaining) ? Math.max(0, Math.ceil(remaining)) : clampNumber(focusMinutes, 1, 180, 25) * 60,
    running,
    finished: Boolean(savedTimer?.finished),
    endAt: running ? Number(savedTimer.endAt) : null,
  };
}

export function appendCompletedSession(sessions, mode, minutes, at = new Date().toISOString()) {
  const previous = Array.isArray(sessions) ? sessions : [];
  if (mode !== "focus") return previous.slice(0, 50);
  const session = { mode: "focus", minutes: Math.max(1, Math.min(180, Math.round(Number(minutes) || 1))), at };
  return [session, ...previous].slice(0, 50);
}

export function neighbors(index, width, height) {
  if (![index, width, height].every(Number.isInteger) || width <= 0 || height <= 0 || index < 0 || index >= width * height) return [];
  const x = index % width;
  const y = Math.floor(index / width);
  const list = [];
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if ((dx || dy) && x + dx >= 0 && x + dx < width && y + dy >= 0 && y + dy < height) list.push((y + dy) * width + x + dx);
    }
  }
  return list;
}
export function createMinefield(width, height, mines, safeIndex, random = Math.random) {
  const cells = width * height;
  const safe = Number.isInteger(safeIndex) && safeIndex >= 0 && safeIndex < cells ? safeIndex : 0;
  const blocked = new Set([safe, ...neighbors(safe, width, height)]);
  const candidates = Array.from({ length: width * height }, (_, index) => index).filter((index) => !blocked.has(index));
  for (let index = candidates.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [candidates[index], candidates[swap]] = [candidates[swap], candidates[index]];
  }
  const mineSet = new Set(candidates.slice(0, Math.min(mines, candidates.length)));
  return Array.from({ length: width * height }, (_, index) => ({ mine: mineSet.has(index), count: neighbors(index, width, height).filter((next) => mineSet.has(next)).length }));
}
export function revealArea(field, width, height, start, revealed = new Set(), flags = new Set()) {
  const next = new Set(revealed);
  if (!Array.isArray(field) || ![width,height,start].every(Number.isSafeInteger) || width <= 0 || height <= 0 || field.length !== width*height || start < 0 || start >= field.length) return next;
  const queue = [start];
  while (queue.length) {
    const index = queue.pop();
    if (next.has(index) || flags.has(index)) continue;
    next.add(index);
    if (!field[index].mine && field[index].count === 0) queue.push(...neighbors(index, width, height));
  }
  return next;
}
export function floodFill(pixels, width, height, x, y, color) {
  if (!pixels || pixels.length !== width*height*4 || ![width,height,x,y].every(Number.isSafeInteger) || width <= 0 || height <= 0 || !color || color.length !== 4 || !Array.from(color).every(v => Number.isInteger(v) && v >= 0 && v <= 255)) return 0;
  if (x < 0 || y < 0 || x >= width || y >= height) return 0;
  const start = y * width + x;
  const [red, green, blue, alpha] = pixels.slice(start * 4, start * 4 + 4);
  if (red === color[0] && green === color[1] && blue === color[2] && alpha === color[3]) return 0;

  const matches = (index) => {
    const offset = index * 4;
    return pixels[offset] === red && pixels[offset + 1] === green &&
      pixels[offset + 2] === blue && pixels[offset + 3] === alpha;
  };
  const stack = [start];
  let painted = 0;
  while (stack.length) {
    const index = stack.pop();
    if (!matches(index)) continue;
    const rowStart = index - index % width;
    const rowEnd = rowStart + width - 1;
    let left = index;
    let right = index;
    while (left > rowStart && matches(left - 1)) left -= 1;
    while (right < rowEnd && matches(right + 1)) right += 1;
    for (let pixel = left; pixel <= right; pixel += 1) pixels.set(color, pixel * 4);
    painted += right - left + 1;

    // Seed each touching run once instead of stacking four neighbors per pixel.
    for (let dy = -1; dy <= 1; dy += 2) {
      const adjacent = rowStart + dy * width;
      if (adjacent < 0 || adjacent >= width * height) continue;
      let inRun = false;
      for (let pixel = left + dy * width; pixel <= right + dy * width; pixel += 1) {
        const matching = matches(pixel);
        if (matching && !inRun) stack.push(pixel);
        inRun = matching;
      }
    }
  }
  return painted;
}
export function smudgePixels(pixels) { if (!pixels || pixels.length === 0 || pixels.length % 4 !== 0) return pixels; const totals = [0, 0, 0, 0]; for (let offset = 0; offset < pixels.length; offset += 4) for (let channel = 0; channel < 4; channel += 1) totals[channel] += pixels[offset + channel]; const count = pixels.length / 4; for (let offset = 0; offset < pixels.length; offset += 4) for (let channel = 0; channel < 4; channel += 1) pixels[offset + channel] = Math.round((pixels[offset + channel] * 2 + totals[channel] / count) / 3); return pixels; }
export function shapePoints(kind, x0, y0, x1, y1) {
  if (kind === "line") return linePoints(x0, y0, x1, y1);
  if (kind === "rect") return [...linePoints(x0, y0, x1, y0), ...linePoints(x1, y0, x1, y1), ...linePoints(x1, y1, x0, y1), ...linePoints(x0, y1, x0, y0)];
  if (kind !== "ellipse" && kind !== "circle") return linePoints(x0, y0, x1, y1);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const rx = Math.abs(x1 - x0) / 2;
  const ry = Math.abs(y1 - y0) / 2;
  const steps = Math.max(8, Math.round(Math.PI * 2 * Math.max(rx, ry)));
  const ring = Array.from({ length: steps + 1 }, (_, index) => [Math.round(cx + rx * Math.cos(index / steps * Math.PI * 2)), Math.round(cy + ry * Math.sin(index / steps * Math.PI * 2))]);
  return ring.slice(1).flatMap((point, index) => linePoints(ring[index][0], ring[index][1], point[0], point[1]));
}
export function linePoints(x0, y0, x1, y1) {
  const points = [];
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const stepX = x0 < x1 ? 1 : -1;
  const stepY = y0 < y1 ? 1 : -1;
  let error = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    points.push([x, y]);
    if (x === x1 && y === y1) return points;
    const doubled = 2 * error;
    if (doubled >= dy) {
      error += dy;
      x += stepX;
    }
    if (doubled <= dx) {
      error += dx;
      y += stepY;
    }
  }
}
export function monthGrid(year, month) {
  if (!Number.isInteger(year) || year < 1 || year > 9999 || !Number.isSafeInteger(month)) throw new RangeError('Use a year from 1 to 9999 and an integer month offset.');
  const anchor = new Date(0); anchor.setUTCFullYear(year,month,1);anchor.setUTCHours(0,0,0,0);
  if (!Number.isFinite(anchor.getTime()) || anchor.getUTCFullYear() < 1 || anchor.getUTCFullYear() > 9999) throw new RangeError('Calendar month is outside supported years.');
  const first = new Date(anchor);first.setUTCDate(1-anchor.getUTCDay());
  const start = first.getTime();
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start + index * 86400000);
    return { date: day.toISOString().slice(0, 10), day: day.getUTCDate(), inMonth: day.getUTCMonth() === anchor.getUTCMonth() };
  });
}
function safeFileParent(item, filesById) { if (!item.parent || filesById.get(item.parent)?.kind !== "folder" || item.parent === item.id) return null; const visited = new Set([item.id]); let parent = item.parent; while (parent) { if (visited.has(parent)) return null; visited.add(parent); parent = filesById.get(parent)?.parent || null; } return item.parent; }
function cleanFiles(list, makeId) { return Array.isArray(list) ? list.filter((item) => item && (item.kind === "folder" || item.kind === "text") && typeof item.name === "string" && item.name.trim()).slice(0, 512).map((item) => ({ id: typeof item.id === "string" && item.id ? item.id.slice(0, 80) : makeId(), kind: item.kind, name: item.name.trim().replace(/[\\/]/g, "-").slice(0, 80), parent: typeof item.parent === "string" ? item.parent.slice(0, 80) : null, content: item.kind === "text" && typeof item.content === "string" ? item.content.slice(0, 200000) : "", ...(typeof item.modifiedAt === "string" && !Number.isNaN(Date.parse(item.modifiedAt)) ? { modifiedAt: item.modifiedAt } : {}) })) : []; }
export function normalizeData(value, makeId = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`) {
  const files = cleanFiles(value?.files, makeId);
  const defaults = makeDefaultData();
  const filesById = new Map(files.map((item) => [item.id, item]));
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const logs = Array.isArray(source.logs) ? source.logs.map((entry) => {
    const h = Number(entry?.h);
    const text = typeof entry?.text === "string" ? entry.text.trim() : "";
    if (!Number.isFinite(h) || h <= 0 || !text) return null;
    return {
      id: typeof entry.id === "string" && entry.id ? entry.id : makeId(),
      h,
      text,
      at: typeof entry.at === "string" ? entry.at : new Date().toISOString(),
      project: typeof entry.project === "string" ? entry.project.trim().slice(0, 48) : "",
      tags: normalizeTags(entry.tags),
    };
  }).filter(Boolean) : [];
  const sessions = Array.isArray(source.sessions) ? source.sessions.map((session) => {
    const minutes = Number(session?.minutes);
    if (!Number.isFinite(minutes) || minutes < 1 || !["focus", "break"].includes(session?.mode)) return null;
    return { mode: session.mode, minutes: Math.min(180, Math.round(minutes)), at: typeof session.at === "string" ? session.at : new Date().toISOString() };
  }).filter(Boolean).slice(0, 50) : [];
  const tasks = Array.isArray(source.tasks) ? source.tasks.map((task) => ({ id: typeof task?.id === "string" && task.id ? task.id : makeId(), text: typeof task?.text === "string" ? task.text.trim().slice(0, 160) : "", done: Boolean(task?.done), createdAt: typeof task?.createdAt === "string" ? task.createdAt : new Date().toISOString(), ...(isCalendarDate(task?.due) ? { due: task.due } : {}), ...(task?.important === true ? { important: true } : {}) })).filter((task) => task.text).slice(0, 200) : [];
  const savedTimer = source.timerState && typeof source.timerState === "object" ? source.timerState : null;
  const noteHistory = Array.isArray(source.noteHistory) ? limitNoteHistory(source.noteHistory.map((revision) => {
    if (!revision || typeof revision.text !== "string" || !revision.text.trim()) return null;
    const stats = noteStats(revision.text);
    return {
      id: typeof revision.id === "string" && revision.id ? revision.id : makeId(),
      text: revision.text,
      at: typeof revision.at === "string" ? revision.at : new Date().toISOString(),
      ...stats,
    };
  }).filter(Boolean)) : [];
  const hasEndAt = savedTimer?.endAt !== null && savedTimer?.endAt !== undefined && Number.isFinite(Number(savedTimer.endAt));
  const finished = Boolean(savedTimer?.finished);
  const running = Boolean(savedTimer?.running && hasEndAt && !finished);
  const timerState = savedTimer && ["focus", "break"].includes(savedTimer.mode) && Number.isFinite(Number(savedTimer.secondsLeft))
    ? {
        mode: savedTimer.mode,
        secondsLeft: Math.max(0, Math.min(180 * 60, Math.floor(Number(savedTimer.secondsLeft)))),
        running,
        finished,
        endAt: running ? Number(savedTimer.endAt) : null,
      }
    : null;
  return {
    notes: typeof source.notes === "string" ? source.notes : defaults.notes,
    noteHistory,
    focusMin: clampNumber(source.focusMin, 1, 180, defaults.focusMin),
    breakMin: clampNumber(source.breakMin, 1, 60, defaults.breakMin),
    longBreakMin: clampNumber(source.longBreakMin, 1, 90, defaults.longBreakMin),
    theme: ["dark", "olive", "light", "royale", "zune", "classic"].includes(source.theme) ? source.theme : "dark",
    effects: ["full", "subtle", "grid", "off"].includes(source.effects) ? source.effects : defaults.effects,
    wallpaper: ["classic", "midnight", "aurora", "graphite", "spectrum", "none", "custom"].includes(source.wallpaper) ? source.wallpaper : defaults.wallpaper,
    rockPets: clampNumber(source.rockPets, 0, 1000000000, defaults.rockPets),
    rockName: typeof source.rockName === "string" ? source.rockName.trim().slice(0, 24) : "",
    rockDialogue: source.rockDialogue && Number.isInteger(source.rockDialogue.size) && source.rockDialogue.size > 0 && source.rockDialogue.size <= 10000 ? { size: source.rockDialogue.size, remaining: Array.isArray(source.rockDialogue.remaining) ? [...new Set(source.rockDialogue.remaining.slice(0, 10000).filter((index) => Number.isInteger(index) && index >= 0 && index < source.rockDialogue.size))] : [], recent: Array.isArray(source.rockDialogue.recent) ? source.rockDialogue.recent.slice(-12).filter((index) => Number.isInteger(index) && index >= 0 && index < source.rockDialogue.size) : [] } : null,
    focusLabel: typeof source.focusLabel === "string" ? source.focusLabel.slice(0, 80) : "",
    calcTape: Array.isArray(source.calcTape) ? source.calcTape.filter((row) => Array.isArray(row) && row.length === 2 && row.every((part) => typeof part === "string")).slice(0, 5).map(([sum, answer]) => [sum.slice(0, 120), answer.slice(0, 40)]) : [],
    weekGoal: clampNumber(source.weekGoal, 0, 80, 0),
    samplesInstalled: source.samplesInstalled === true,
    views: { filesSort: ["name", "size", "type", "date"].includes(source.views?.filesSort) ? source.views.filesSort : "name", taskShow: ["all", "open", "done"].includes(source.views?.taskShow) ? source.views.taskShow : "all", taskSort: ["newest", "name", "open", "due", "important"].includes(source.views?.taskSort) ? source.views.taskSort : "newest" },
    runHistory: Array.isArray(source.runHistory) ? [...new Set(source.runHistory.filter((item) => typeof item === "string" && item.trim()).map((item) => item.trim().slice(0, 60)))].slice(0, 8) : [],
    showTips: source.showTips !== false,
    tipIndex: clampNumber(source.tipIndex, 0, 999, 0),
    sounds: source.sounds !== false,
    mineBest: clampNumber(source.mineBest, 0, 999, defaults.mineBest),
    mineBests: { intermediate: clampNumber(source.mineBests?.intermediate, 0, 999, 0), expert: clampNumber(source.mineBests?.expert, 0, 999, 0) },
    mineLevel: ["beginner", "intermediate", "expert", "custom"].includes(source.mineLevel) ? source.mineLevel : defaults.mineLevel,
    mineCustom: mineCustomField(source.mineCustom) || defaults.mineCustom,
    paintImage: typeof source.paintImage === "string" && source.paintImage.startsWith("data:image/png;base64,") && source.paintImage.length < 300000 ? source.paintImage : defaults.paintImage,
    events: Array.isArray(source.events) ? source.events.filter((event) => event && isCalendarDate(event.date) && typeof event.text === "string" && event.text.trim()).map((event) => ({ id: typeof event.id === "string" && event.id ? event.id : makeId(), date: event.date, text: event.text.trim().slice(0, 160), ...(/^([01]\d|2[0-3]):[0-5]\d$/.test(event.time) ? { time: event.time, ...(event.reminded ? { reminded: isCalendarDate(event.reminded) ? event.reminded : true } : {}) } : {}), ...(["weekly", "monthly", "yearly"].includes(event.repeat) ? { repeat: event.repeat } : {}) })).slice(0, 500) : [],
    screensaver: source.screensaver !== false,
    saverStyle: ["logo", "starfield", "mystify", "blank"].includes(source.saverStyle) ? source.saverStyle : defaults.saverStyle,
    saverWait: [1, 3, 5, 10, 15].includes(Number(source.saverWait)) ? Number(source.saverWait) : defaults.saverWait,
    cursorType: ["pixel", "system", "crosshair", "pointer", "wait", "text"].includes(source.cursorType) ? source.cursorType : defaults.cursorType,
    wallpaperFit: ["stretch", "center", "tile"].includes(source.wallpaperFit) ? source.wallpaperFit : defaults.wallpaperFit,
    deskColor: /^#[0-9a-f]{6}$/i.test(source.deskColor) ? source.deskColor.toLowerCase() : defaults.deskColor,
    fontSize: source.fontSize === "large" ? "large" : "normal",
    iconSize: source.iconSize === "large" ? "large" : "normal",
    showClock: source.showClock !== false,
    showQuickLaunch: source.showQuickLaunch !== false,
    showIcons: source.showIcons !== false,
    autoHideTaskbar: source.autoHideTaskbar === true,
    brightness: clampNumber(source.brightness, 70, 130, defaults.brightness),
    contrast: clampNumber(source.contrast, 70, 140, defaults.contrast),
    clock24: source.clock24 === true,
    windows: Array.isArray(source.windows) ? source.windows.filter((item) => item && typeof item.id === "string" && item.id).slice(0, 20).map((item) => ({ id: item.id.slice(0, 40), left: clampNumber(item.left, 0, 10000, 0), top: clampNumber(item.top, 0, 10000, 0), width: clampNumber(item.width, 120, 10000, 420), height: clampNumber(item.height, 100, 10000, 320), minimized: Boolean(item.minimized), maximized: Boolean(item.maximized) })) : [],
    files: files.map((item) => ({ ...item, parent: safeFileParent(item, filesById) })),
    recycle: Array.isArray(source.recycle) ? source.recycle.filter((entry) => entry && typeof entry === "object").map((entry) => ({ id: typeof entry.id === "string" && entry.id ? entry.id.slice(0, 80) : makeId(), deletedAt: typeof entry.deletedAt === "string" ? entry.deletedAt.slice(0, 40) : "", items: cleanFiles(entry.items, makeId) })).filter((entry) => entry.items.length).slice(0, 50) : [],
    iconPositions: source.iconPositions && typeof source.iconPositions === "object" && !Array.isArray(source.iconPositions) ? Object.fromEntries(Object.entries(source.iconPositions).filter(([id, spot]) => id && spot && typeof spot === "object").slice(0, 100).map(([id, spot]) => [id.slice(0, 40), { x: clampNumber(spot.x, 0, 10000, 0), y: clampNumber(spot.y, 0, 10000, 0) }])) : {},
    iconNames: source.iconNames && typeof source.iconNames === "object" && !Array.isArray(source.iconNames) ? Object.fromEntries(Object.entries(source.iconNames).filter(([id, name]) => id && typeof name === "string" && name.trim()).slice(0, 50).map(([id, name]) => [id.slice(0, 40), name.trim().slice(0, 40)])) : {},
    deskFolders: cleanDeskFolders(source.deskFolders),
    iconGrid: source.iconGrid !== false,
    volume: clampNumber(source.volume, 0, 100, defaults.volume),
    recentChars: typeof source.recentChars === "string" ? [...new Set([...source.recentChars])].slice(0, 5).join("") : "",
    recentFiles: Array.isArray(source.recentFiles) ? [...new Set(source.recentFiles.filter((id) => typeof id === "string" && id).map((id) => id.slice(0, 80)))].slice(0, 10) : [],
    dragContents: source.dragContents !== false,
    transitions: source.transitions !== false,
    notesWrap: source.notesWrap !== false,
    notesFont: ["sans", "mono", "serif"].includes(source.notesFont) ? source.notesFont : defaults.notesFont,
    notesSize: [11, 12, 14, 16, 20].includes(Number(source.notesSize)) ? Number(source.notesSize) : defaults.notesSize,
    launches: source.launches && typeof source.launches === "object" && !Array.isArray(source.launches) ? Object.fromEntries(Object.entries(source.launches).slice(0, 100).map(([id, count]) => [id.slice(0, 40), clampNumber(count, 0, 1000000, 0)]).filter(([, count]) => count > 0)) : {},
    startPins: Array.isArray(source.startPins) ? [...new Set(source.startPins.filter((id) => typeof id === "string" && id).map((id) => id.slice(0, 40)))].slice(0, 12) : defaults.startPins,
    quickLaunch: Array.isArray(source.quickLaunch) ? [...new Set(source.quickLaunch.filter((id) => typeof id === "string" && id).map((id) => id.slice(0, 40)))].slice(0, 8) : defaults.quickLaunch,
    iconOrder: Array.isArray(source.iconOrder) ? [...new Set(source.iconOrder.filter((id) => typeof id === "string" && id).map((id) => id.slice(0, 40)))].slice(0, 100) : [],
    logs,
    sessions,
    tasks,
    timerState,
  };
}

function csvCell(value) {
  let text = String(value ?? "");
  if (/^[\s\u0000-\u001f]*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

export function logsToCsv(logs) {
  const rows = [["Date", "Hours", "Project", "Tags", "Description"]];
  for (const entry of Array.isArray(logs) ? logs : []) {
    if (!entry || typeof entry !== "object") continue;
    rows.push([entry.at, entry.h, entry.project || "", normalizeTags(entry.tags).join(", "), entry.text]);
  }
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
export function copyName(name, taken) {
  const names = new Set(Array.isArray(taken) ? taken : []), base = String(name ?? "").slice(0, 80);
  if (!names.has(base)) return base;
  for (let count = 1; ; count++) {
    const prefix = count === 1 ? 'Copy of ' : `Copy (${count}) of `;
    const candidate = prefix + base.slice(0, Math.max(0, 80-prefix.length));
    if (!names.has(candidate)) return candidate;
  }
}
export function cloneFiles(files, id, parent, makeId) {
  if (!Array.isArray(files)) return [];
  const source = files.find(item => item.id === id);
  if (!source) return [];
  const children = new Map();
  for (const item of files) {
    if (!children.has(item.parent)) children.set(item.parent, []);
    children.get(item.parent).push(item);
  }
  const copies = [], visited = new Set(), usedIds = new Set(files.map(item=>item.id));
  const stack = [{item:source,parent,name:copyName(source.name,(children.get(parent)||[]).map(item=>item.name))}];
  while (stack.length) {
    const current = stack.pop(), item = current.item;
    if (visited.has(item.id)) throw new RangeError('Folder graph contains duplicate or cyclic IDs.');
    visited.add(item.id);
    const nextId=makeId();
    if (typeof nextId !== 'string' || !nextId || usedIds.has(nextId)) throw new RangeError('Cloned file IDs must be new unique strings.');
    usedIds.add(nextId);
    const copy = {...item,id:nextId,parent:current.parent,name:current.name};
    copies.push(copy);
    const nested=children.get(item.id)||[];
    for(let i=nested.length-1;i>=0;i--) stack.push({item:nested[i],parent:copy.id,name:nested[i].name});
  }
  return copies;
}
export function isCalendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  if (!Number.isInteger(year) || year < 1 || year > 9999) return false;
  const at = new Date(value + "T00:00:00Z");
  return Number.isFinite(at.getTime()) && at.toISOString().slice(0, 10) === value;
}
export function eventOn(event, date) { if (!event || !isCalendarDate(event.date) || !isCalendarDate(date)) return false; if (date === event.date) return true; if (!event.repeat || date < event.date) return false; if (event.repeat === "yearly") return date.slice(5) === event.date.slice(5); if (event.repeat === "monthly") return date.slice(8) === event.date.slice(8); return Math.round((Date.parse(date + "T00:00Z") - Date.parse(event.date + "T00:00Z")) / 86400000) % 7 === 0; }
export function nextOccurrence(event,after) {
  if(!event||!isCalendarDate(event.date)||!isCalendarDate(after))return null;
  if(event.date>after)return event.date;
  if(!event.repeat)return null;
  const start=Date.parse(event.date+'T00:00Z'),boundary=Date.parse(after+'T00:00Z');
  if(event.repeat!=='monthly'&&event.repeat!=='yearly'){
    const next=new Date(start+(Math.floor((boundary-start)/604800000)+1)*604800000).toISOString().slice(0,10);
    return isCalendarDate(next)?next:null;
  }
  const month=Number(event.date.slice(5,7))-1,day=Number(event.date.slice(8,10));
  const firstYear=Number(after.slice(0,4)),firstMonth=Number(after.slice(5,7))-1;
  const attempts=event.repeat==='yearly'?9:97;
  for(let step=0;step<attempts;step++){
    const serial=firstYear*12+firstMonth+step;
    const year=event.repeat==='yearly'?firstYear+step:Math.floor(serial/12);
    const wantedMonth=event.repeat==='yearly'?month:serial%12;
    if(year>9999)return null;
    const candidate=new Date(0);candidate.setUTCFullYear(year,wantedMonth,day);candidate.setUTCHours(0,0,0,0);
    if(candidate.getUTCMonth()!==wantedMonth||candidate.getUTCDate()!==day)continue;
    const date=candidate.toISOString().slice(0,10);
    if(date>after&&date>=event.date)return date;
  }
  return null;
}

export function caretPosition(text, index) { const before = String(text).slice(0, Math.max(0, index)); const lines = before.split("\n"); return [lines.length, lines[lines.length - 1].length + 1]; }
export function mineCustomField(value) { const [width, height, mines] = (Array.isArray(value) ? value : String(value ?? "").match(/\d+/g) || []).map(Number); if (![width, height, mines].every(Number.isFinite)) return null; const w = clampNumber(width, 8, 30, 9); const h = clampNumber(height, 8, 24, 9); return [w, h, clampNumber(mines, 1, w * h - 9, 10)]; }
export function localDay(date = new Date()) { return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0"); }

function cleanDeskFolders(list) { const seen = new Set(); return (Array.isArray(list) ? list : []).filter((folder) => folder && typeof folder.id === "string" && folder.id && typeof folder.name === "string").slice(0, 20).map((folder) => ({ id: folder.id.slice(0, 40), name: folder.name.trim().slice(0, 40) || "New Folder", apps: (Array.isArray(folder.apps) ? folder.apps : []).filter((id) => typeof id === "string" && id && !seen.has(id) && seen.add(id)).slice(0, 40) })).filter((folder) => folder.apps.length); }
export function newFolderName(taken) { const names = new Set(taken); if (!names.has("New Folder")) return "New Folder"; let count = 2; while (names.has("New Folder (" + count + ")")) count += 1; return "New Folder (" + count + ")"; }

/** Summarize normalized checklist records for a caller-selected local date. */
export function taskSummary(tasks,today=localDay()) {
  if(!isCalendarDate(today))throw new RangeError('Use a valid calendar date.');
  const rows=(Array.isArray(tasks)?tasks:[]).filter(task=>task&&typeof task.text==='string'&&task.text.trim());
  const pending=rows.filter(task=>task.done!==true);
  return {total:rows.length,completed:rows.length-pending.length,pending:pending.length,
    overdue:pending.filter(task=>isCalendarDate(task.due)&&task.due<today).length,
    dueToday:pending.filter(task=>task.due===today).length,
    undated:pending.filter(task=>!isCalendarDate(task.due)).length,
    important:pending.filter(task=>task.important===true).length};
}

/** Project a bounded local-date window; output contains only event display fields. */
export function upcomingEvents(events,from=localDay(),days=14,limit=100) {
  if(!isCalendarDate(from)||!Number.isSafeInteger(days)||days<0||days>366||!Number.isSafeInteger(limit)||limit<0||limit>1000)throw new RangeError('Use a valid start date and bounded integer window/limit.');
  if(limit===0)return [];
  const items=(Array.isArray(events)?events:[]).filter(e=>e&&isCalendarDate(e.date)&&typeof e.text==='string'&&e.text.trim()).map((e,index)=>({id:typeof e.id==='string'?e.id:'',text:e.text,date:e.date,time:/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time)?e.time:null,repeat:['weekly','monthly','yearly'].includes(e.repeat)?e.repeat:undefined,index})).sort((a,b)=>(a.time??'')<(b.time??'')?-1:(a.time??'')>(b.time??'')?1:a.index-b.index);
  const start=Date.parse(from+'T00:00Z'),result=[];
  for(let offset=0;offset<days;offset++){
    const date=new Date(start+offset*86400000).toISOString().slice(0,10);if(!isCalendarDate(date))break;
    for(const event of items)if(eventOn(event,date)){result.push({id:event.id,date,text:event.text,time:event.time});if(result.length===limit)return result;}
  }
  return result;
}
