'use strict';
const canvas = document.querySelector('#game'), ctx = canvas.getContext('2d'), overlay = document.querySelector('#overlay'), start = document.querySelector('#start');
const unlockOption = document.querySelector('#unlock-option'), unlockSelect = document.querySelector('#unlock-select'), unlockStatus = document.querySelector('#unlock-status');
const unlockKey = 'floorboards-lantern-unlock-v1';
const profileKeys = { scout: 'floorboards-scout-unlock-v1', vanguard: 'floorboards-vanguard-unlock-v1' };
const profileOptions = { scout: document.querySelector('#scout-option'), vanguard: document.querySelector('#vanguard-option') }, profileSelects = { scout: document.querySelector('#scout-select'), vanguard: document.querySelector('#vanguard-select') };
function loadProfile(id) { try {
    return localStorage.getItem(profileKeys[id]) === '1';
}
catch {
    return false;
} }
let profiles = { scout: loadProfile('scout'), vanguard: loadProfile('vanguard') };
function saveProfile(id) { profiles[id] = true; displayUnlock(); try {
    localStorage.setItem(profileKeys[id], '1');
    return localStorage.getItem(profileKeys[id]) === '1';
}
catch {
    return false;
} }
function loadUnlock() { try {
    return localStorage.getItem(unlockKey) === '1';
}
catch {
    return false;
} }
let lanternUnlocked = loadUnlock();
function displayUnlock() { if (unlockOption)
    unlockOption.hidden = !lanternUnlocked; for (const id of Object.keys(profiles))
    if (profileOptions[id])
        profileOptions[id].hidden = !profiles[id]; }
function saveUnlock() { lanternUnlocked = true; displayUnlock(); try {
    localStorage.setItem(unlockKey, '1');
    return localStorage.getItem(unlockKey) === '1';
}
catch {
    return false;
} }
displayUnlock();
for (const choice of [unlockSelect, ...Object.values(profileSelects)].filter(Boolean))
    choice.addEventListener('change', () => { if (choice.checked)
        for (const other of [unlockSelect, ...Object.values(profileSelects)].filter(Boolean))
            if (other !== choice)
                other.checked = false; });
const guide = document.querySelector('#guide'), guideOpen = document.querySelector('#guide-open'), guideClose = document.querySelector('#guide-close');
const pauseReference = document.querySelector('#pause-reference'), pauseResume = document.querySelector('#pause-resume'), pauseGuide = document.querySelector('#pause-guide');
let pausedBeforeGuide = false, guideOpener = null;
function syncPause() { if (pauseReference)
    pauseReference.hidden = !(game && paused); }
function setPaused(value, focus = false) { paused = value; keys.clear(); syncPause(); if (focus) {
    if (paused)
        pauseResume?.focus();
    else
        canvas.focus();
} }
function openGuide(event) { guideOpener = event.currentTarget; pausedBeforeGuide = paused; paused = true; keys.clear(); syncPause(); guide.showModal(); guideClose.focus(); }
if (guide && guideOpen && guideClose) {
    guideOpen.addEventListener('click', openGuide);
    pauseGuide?.addEventListener('click', openGuide);
    guideClose.addEventListener('click', () => guide.close());
    guide.addEventListener('close', () => { paused = pausedBeforeGuide; keys.clear(); syncPause(); guideOpener?.focus(); });
}
pauseResume?.addEventListener('click', () => setPaused(false, true));
const seedInput = document.querySelector('#seed-input'), seedInfo = document.querySelector('#seed-info'), pauseSeed = document.querySelector('#pause-seed');
const W = 960, H = 600, bounds = { l: 90, r: 870, t: 105, b: 535 }, keys = new Set();
let game, last = 0, paused = false, random = Math.random;
const rand = (a, b) => a + random() * (b - a), pick = (a) => a[Math.floor(random() * a.length)], clamp = (n, a, b) => Math.max(a, Math.min(b, n));
function room(type, x, y) { return { type, x, y, visited: false, clear: ['start', 'treasure', 'shop', 'secret', 'deal', 'sanctuary', 'challenge', 'curse', 'superSecret'].includes(type), locked: false, enemies: [], drops: [], rocks: [], doors: {}, hiddenDoors: {}, reward: false }; }
function floor() { random = Rules.seededRandom(game.seed + ':' + game.floor); game.floorRedDamage = false; let { rooms, boss, treasure, shop } = Rules.floorRooms(room, random), occupied = new Set(rooms.map(r => r.x + ',' + r.y)); boss.type = 'boss'; treasure.type = 'treasure'; treasure.clear = true; treasure.locked = game.floor > 1; treasure.drops = [{ type: 'upgrade', x: 480, y: 315, item: pick(['damage', 'rate', 'speed', 'range', 'health', 'double', 'pierce', 'burst', 'spectral', 'bounce', 'return', 'wisp', 'orbit']) }]; let activeItem = pick(['fury', 'bell']); treasure.drops.push({ type: 'active', x: 620, y: 315, item: activeItem }); shop.type = 'shop'; shop.clear = true; shop.locked = true; shop.drops = [{ type: 'heart', x: 360, y: 315, price: 3 }, { type: 'key', x: 440, y: 315, price: 5 }, { type: 'bomb', x: 520, y: 315, price: 5 }, { type: 'upgrade', x: 600, y: 315, price: 10, item: pick(['damage', 'rate', 'double', 'pierce', 'burst', 'spectral', 'bounce', 'return', 'wisp', 'orbit']) }, { type: 'battery', x: 680, y: 315, price: 5 }]; let challenge = Rules.attachChallenge(rooms, room); occupied.add(challenge.x + ',' + challenge.y); challenge.drops = [{ type: 'challengeChest', x: 480, y: 315, item: pick(['damage', 'rate', 'speed', 'range', 'health', 'double', 'pierce', 'burst', 'spectral', 'bounce', 'return', 'wisp', 'orbit']) }]; let curse = Rules.attachOptional(rooms, room, 'curse'); occupied.add(curse.x + ',' + curse.y); curse.drops = [{ type: 'redChest', x: 415, y: 315 }, { type: 'redChest', x: 545, y: 315 }]; let candidates = []; for (let x = -4; x <= 4; x++)
    for (let y = -4; y <= 4; y++) {
        if (occupied.has(x + ',' + y))
            continue;
        let near = rooms.filter(r => ['start', 'normal'].includes(r.type) && Math.abs(r.x - x) + Math.abs(r.y - y) === 1);
        if (near.length)
            candidates.push({ x, y, near });
    } candidates.sort((a, b) => b.near.length - a.near.length); let choice = pick(candidates.filter(c => c.near.length === candidates[0].near.length)); let secret = room('secret', choice.x, choice.y); secret.drops = [{ type: 'coin', x: 430, y: 300 }, { type: 'soul', x: 480, y: 300 }, { type: 'black', x: 530, y: 300 }, { type: 'card', effect: pick(['fool', 'lovers', 'death']), x: 480, y: 365 }]; for (const neighbor of choice.near) {
    let dx = secret.x - neighbor.x, dy = secret.y - neighbor.y, dir = dx === 1 ? 'right' : dx === -1 ? 'left' : dy === 1 ? 'down' : 'up', opposite = { left: 'right', right: 'left', up: 'down', down: 'up' }[dir];
    neighbor.hiddenDoors[dir] = secret;
    secret.hiddenDoors[opposite] = neighbor;
} rooms.push(secret); let superChoices = Rules.superSecretCandidates(rooms, boss); if (superChoices.length) {
    let c = pick(superChoices), hidden = room('superSecret', c.x, c.y), n = c.neighbor, dx = c.x - n.x, dy = c.y - n.y, dir = dx === 1 ? 'right' : dx === -1 ? 'left' : dy === 1 ? 'down' : 'up', opposite = { left: 'right', right: 'left', up: 'down', down: 'up' }[dir];
    n.hiddenDoors[dir] = hidden;
    hidden.hiddenDoors[opposite] = n;
    hidden.drops = [{ type: 'goldChest', x: 480, y: 315 }, { type: 'soul', x: 550, y: 315 }];
    rooms.push(hidden);
} game.rooms = rooms; game.current = rooms[0]; enter(rooms[0]); }
function newGame(seedOverride) { let requested = String(seedOverride ?? seedInput?.value ?? '').trim().toUpperCase().slice(0, 20), seed = requested || Math.floor(Math.random() * 4294967296).toString(36).toUpperCase(); game = { seed, customSeed: !!requested, bargainVisited: false, bargainTaken: false, floor: 1, rooms: [], current: null, player: { x: 480, y: 320, hp: 6, maxHp: 6, speed: 190, damage: 3.5, rate: .30, range: 330, shot: 0, iframes: 0, bombs: 1, keys: 1, coins: 0, charge: 3, active: 'patchwork', activeSwapDelay: 0, roomDamage: 0, wispShot: 0, shields: [], consumable: null, swapDelay: 0 }, shots: [], bombs: [], particles: [], time: 0, message: '', messageTime: 0 }; if (lanternUnlocked && unlockSelect?.checked) {
    Rules.addShield(game.player, 'soul');
    game.player.speed += 25;
}
else if (profiles.scout && profileSelects.scout?.checked) {
    Object.assign(game.player, { hp: 4, maxHp: 4, speed: 215, keys: 2, coins: 3 });
}
else if (profiles.vanguard && profileSelects.vanguard?.checked) {
    Object.assign(game.player, { hp: 8, maxHp: 8, speed: 165, bombs: 0 });
} if (seedInfo)
    seedInfo.textContent = 'Last run seed: ' + seed + (requested ? ' · unlocks disabled' : ''); if (pauseSeed)
    pauseSeed.textContent = 'Seed: ' + seed + (requested ? ' · unlocks disabled' : ''); floor(); }
const isBoss = (e) => ['boss', 'mason', 'warden', 'watcher'].includes(e.type);
function enter(r) { if (r.type === 'deal')
    game.bargainVisited = true; game.player.roomDamage = 0; game.current = r; game.shots = []; game.bombs = []; if (!r.visited) {
    r.visited = true;
    if (r.type === 'normal') {
        let n = 2 + Math.floor(random() * 3) + Math.min(game.floor - 1, 2), layout = Rules.roomGeometry(n, game.player, random);
        r.rocks = layout.rocks;
        for (let i = 0; i < layout.enemies.length; i++) {
            let spot = layout.enemies[i];
            r.enemies.push(enemy(i === 0 && Rules.stage(game.floor).name !== 'BASEMENT' ? (Rules.stage(game.floor).name === 'DEPTHS' ? 'fan' : 'burrower') : pick(Rules.stage(game.floor).enemies), spot.x, spot.y));
        }
        let champion = Rules.championType(game.floor, random());
        if (champion && r.enemies.length)
            Rules.makeChampion(pick(r.enemies), champion);
    }
    if (r.type === 'boss')
        r.enemies.push(enemy(Rules.stage(game.floor).boss, 480, 260));
} game.message = r.type === 'boss' ? ({ boss: 'THE CELLAR KEEPER', mason: 'THE STONE MASON', warden: 'THE HOLLOW WARDEN', watcher: 'THE LAST WATCHER' })[Rules.stage(game.floor).boss] : r.type === 'treasure' ? 'A STRANGE FIND' : r.type === 'shop' ? 'THE LITTLE SHOP' : r.type === 'secret' ? 'A HIDDEN ROOM' : r.type === 'deal' ? 'THE BARGAIN' : r.type === 'sanctuary' ? 'THE SANCTUARY · CHOOSE ONE' : r.type === 'challenge' ? 'THE CHALLENGE' : r.type === 'curse' ? 'THE CURSE ROOM' : r.type === 'superSecret' ? 'A DEEPER SECRET' : `${Rules.stage(game.floor).name} ${Rules.stage(game.floor).number}`; game.messageTime = 1.5; }
function challengeWave(r) { let layout = Rules.roomGeometry(2 + Math.min(game.floor - 1, 2), game.player, random); for (const spot of layout.enemies)
    r.enemies.push(enemy(pick(Rules.stage(game.floor).enemies), spot.x, spot.y)); r.clear = false; game.message = `CHALLENGE · WAVE ${r.wave} / 3`; game.messageTime = 2; }
function enemy(type, x, y) { let boss = ['boss', 'mason', 'warden', 'watcher'].includes(type), hp = boss ? 65 + game.floor * 12 : type === 'spitter' || type === 'fan' ? 12 : type === 'burrower' ? 15 : type === 'charger' ? 14 : 9; return { type, x, y, hp, max: hp, t: rand(.6, 1.4), hit: 0, phase: 'up', phaseTime: 1.4, volley: 0 }; }
function hurtPlayer(amount = 1) { let p = game.player; if (p.iframes > 0)
    return; let oldRed = p.hp, explosions = Rules.damage(p, amount); if (p.hp < oldRed)
    game.floorRedDamage = true; if (explosions) {
    for (let e of game.current.enemies)
        if (e.phase !== 'buried')
            e.hp -= 40 * explosions;
    burst(p.x, p.y, '#a891c3', 18);
} p.iframes = 1.05; if (p.hp <= 0 && !p.shields.length) {
    game = null;
    show('The descent ends.', 'Every descent is different. Take a breath and try again.', 'Try again');
} }
function show(title, body, label) { syncPause(); overlay.querySelector('h2').textContent = title; overlay.querySelector('p:not(.eyebrow)').textContent = body; start.textContent = label; overlay.classList.remove('hidden'); }
function moveEntity(e, dx, dy, r = 15) { let steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8)); for (let i = 0; i < steps; i++) {
    let nx = clamp(e.x + dx / steps, bounds.l + r, bounds.r - r);
    if (game.current.rocks.every(rock => Math.hypot(nx - rock.x, e.y - rock.y) >= r + 24))
        e.x = nx;
    let ny = clamp(e.y + dy / steps, bounds.t + r, bounds.b - r);
    if (game.current.rocks.every(rock => Math.hypot(e.x - rock.x, ny - rock.y) >= r + 24))
        e.y = ny;
} }
function fire(x, y, dx, dy, enemyShot = false, damage = 0) { game.shots.push({ x, y, dx, dy, enemy: enemyShot, damage, life: enemyShot ? 2.8 : game.player.range / 390 }); }
function burst(x, y, color, n = 7) { for (let i = 0; i < n; i++)
    game.particles.push({ x, y, dx: rand(-90, 90), dy: rand(-90, 90), life: rand(.2, .5), color }); }
function useBomb() { let p = game?.player; if (!p || paused || p.bombs <= 0)
    return; p.bombs--; game.bombs.push({ x: p.x, y: p.y, t: 1.2 }); }
function useItem() { let p = game?.player; if (!p || paused || p.charge < Rules.activeItems[p.active].charges)
    return; p.charge = 0; if (p.active === 'patchwork') {
    p.hp = Math.min(p.maxHp, p.hp + 2);
    game.message = 'PATCHWORK HEART · +1 HEART';
}
else if (p.active === 'fury') {
    p.roomDamage += 2;
    game.message = 'FURY TOME · DAMAGE UP FOR THIS ROOM';
}
else if (p.active === 'bell') {
    for (const e of game.current.enemies)
        if (e.phase !== 'buried')
            e.hp -= 25;
    game.message = 'ASHEN BELL · ROOM DAMAGE';
} game.messageTime = 1.5; }
function useConsumable() { if (!game || paused)
    return; let p = game.player, c = p.consumable; if (!c)
    return; p.consumable = null; game.message = (c.type === 'card' ? 'CARD · ' : 'PILL · ') + c.effect.toUpperCase(); game.messageTime = 2; if (c.effect === 'fool') {
    enter(game.rooms[0]);
    p.x = 480;
    p.y = 320;
} if (c.effect === 'lovers') {
    game.current.drops.push({ type: 'heart', ...Rules.pickupPosition(p.x - 30, p.y, p, game.current.rocks) }, { type: 'heart', ...Rules.pickupPosition(p.x + 30, p.y, p, game.current.rocks) });
} if (c.effect === 'death')
    for (let e of game.current.enemies)
        if (e.phase !== 'buried')
            e.hp -= 40; if (c.effect === 'full health')
    p.hp = p.maxHp; if (c.effect === 'health up')
    Rules.apply('health', p); if (c.effect === 'health down') {
    p.maxHp = Math.min(p.maxHp, Math.max(2, p.maxHp - 2));
    p.hp = Math.min(p.hp, p.maxHp);
    if (!p.hp && !p.shields.length)
        p.hp = 1;
} if (c.effect === 'speed up')
    p.speed += 25; }
function revealSecrets(r, b) { const positions = { left: [90, 320], right: [870, 320], up: [480, 105], down: [480, 535] }, opposite = { left: 'right', right: 'left', up: 'down', down: 'up' }; for (const [dir, target] of Object.entries(r.hiddenDoors)) {
    let [x, y] = positions[dir];
    if (Math.hypot(b.x - x, b.y - y) > 100)
        continue;
    r.doors[dir] = target;
    target.doors[opposite[dir]] = r;
    delete r.hiddenDoors[dir];
    delete target.hiddenDoors[opposite[dir]];
    burst(x, y, '#d6c0a0', 15);
    game.message = 'A HIDDEN DOOR';
    game.messageTime = 2;
} }
function update(dt) {
    if (!game || paused)
        return;
    let g = game, p = g.player, r = g.current;
    g.time += dt;
    p.swapDelay = Math.max(0, p.swapDelay - dt);
    p.activeSwapDelay = Math.max(0, p.activeSwapDelay - dt);
    p.shot -= dt;
    p.wispShot -= dt;
    p.iframes = Math.max(0, p.iframes - dt);
    let mx = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0), my = (keys.has('s') ? 1 : 0) - (keys.has('w') ? 1 : 0), len = Math.hypot(mx, my) || 1;
    moveEntity(p, mx / len * p.speed * dt, my / len * p.speed * dt);
    let fx = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0), fy = (keys.has('arrowdown') ? 1 : 0) - (keys.has('arrowup') ? 1 : 0);
    if ((fx || fy) && p.shot <= 0) {
        if (fx && fy)
            fy = 0;
        for (const shot of Rules.projectiles(p, fx * 390, fy * 390)) {
            fire(p.x, p.y, shot.dx, shot.dy, false, shot.damage);
            Object.assign(g.shots[g.shots.length - 1], { pierce: shot.pierce, burst: shot.burst, homing: shot.homing, spectral: shot.spectral, bounces: shot.bounce ? 2 : 0, returning: shot.returning, returnAt: g.player.range / 780, hitEnemies: [] });
        }
        p.shot = p.rate;
    }
    if ((fx || fy) && p.wisp && p.wispShot <= 0) {
        if (fx && fy)
            fy = 0;
        fire(clamp(p.x - 35, bounds.l + 10, bounds.r - 10), clamp(p.y + 30, bounds.t + 10, bounds.b - 10), fx * 390, fy * 390, false, 3.5);
        Object.assign(g.shots[g.shots.length - 1], { hitEnemies: [], life: 2, familiar: true });
        p.wispShot = .8;
    }
    if (r.clear) {
        let dir = p.x < bounds.l + 20 ? 'left' : p.x > bounds.r - 20 ? 'right' : p.y < bounds.t + 20 ? 'up' : p.y > bounds.b - 20 ? 'down' : null;
        let aligned = dir === 'left' || dir === 'right' ? Math.abs(p.y - 320) < 48 : Math.abs(p.x - 480) < 48;
        if (dir && aligned && r.doors[dir]) {
            let next = r.doors[dir];
            if (!Rules.unlock(next, p)) {
                g.message = 'NEED A KEY';
                g.messageTime = 1;
                return;
            }
            if (r.type === 'curse' || next.type === 'curse') {
                hurtPlayer();
                if (!game)
                    return;
            }
            p.x = dir === 'left' ? bounds.r - 35 : dir === 'right' ? bounds.l + 35 : 480;
            p.y = dir === 'up' ? bounds.b - 35 : dir === 'down' ? bounds.t + 35 : 320;
            enter(next);
            return;
        }
    }
    for (let e of r.enemies) {
        e.hit = Math.max(0, e.hit - dt);
        e.t -= dt;
        let dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1, boss = isBoss(e), moveScale = e.moveScale || 1;
        if (e.type === 'charger') {
            e.phaseTime -= dt;
            if (e.phaseTime <= 0) {
                if (e.phase === 'up') {
                    e.phase = 'rush';
                    e.rushX = dx / d;
                    e.rushY = dy / d;
                    e.phaseTime = .65;
                }
                else {
                    e.phase = 'up';
                    e.phaseTime = 1.25;
                }
            }
            if (e.phase === 'rush')
                moveEntity(e, e.rushX * 220 * dt * moveScale, e.rushY * 220 * dt * moveScale);
        }
        else if (e.type === 'burrower') {
            e.phaseTime -= dt;
            if (e.phaseTime <= 0) {
                e.phase = e.phase === 'up' ? 'buried' : 'up';
                e.phaseTime = e.phase === 'up' ? 1.6 : 1.2;
            }
            if (e.phase === 'buried')
                moveEntity(e, dx / d * 85 * dt * moveScale, dy / d * 85 * dt * moveScale);
        }
        else if (e.type === 'chaser' || boss || d > 220)
            moveEntity(e, dx / d * (boss ? 58 : 75) * dt * moveScale, dy / d * (boss ? 58 : 75) * dt * moveScale, boss ? 30 : 15);
        if (['spitter', 'fan', 'boss', 'mason', 'warden', 'watcher'].includes(e.type) && e.t <= 0) {
            let angle = Math.atan2(dy, dx);
            if (e.type === 'boss') {
                for (let i = 0; i < 8; i++) {
                    let a = i * Math.PI / 4;
                    fire(e.x, e.y, Math.cos(a) * 175, Math.sin(a) * 175, true);
                }
            }
            else if (e.type === 'mason' || e.type === 'fan') {
                let count = e.type === 'mason' ? 5 : 3;
                for (let i = 0; i < count; i++) {
                    let a = angle + (i - (count - 1) / 2) * .20;
                    fire(e.x, e.y, Math.cos(a) * 175, Math.sin(a) * 175, true);
                }
            }
            else if (e.type === 'watcher') {
                if (e.volley % 2 === 0) {
                    for (let i = 0; i < 12; i++) {
                        let a = i * Math.PI / 6;
                        fire(e.x, e.y, Math.cos(a) * 185, Math.sin(a) * 185, true);
                    }
                }
                else {
                    for (let i = -1; i <= 1; i++) {
                        let a = angle + i * .22;
                        fire(e.x, e.y, Math.cos(a) * 230, Math.sin(a) * 230, true);
                    }
                }
                e.volley++;
            }
            else if (e.type === 'warden') {
                for (let i = 0; i < 8; i++) {
                    let a = i * Math.PI / 4 + (e.volley % 2) * Math.PI / 8;
                    fire(e.x, e.y, Math.cos(a) * 190, Math.sin(a) * 190, true);
                }
                e.volley++;
            }
            else
                fire(e.x, e.y, Math.cos(angle) * 175, Math.sin(angle) * 175, true);
            e.t = boss ? 1.6 : 2.1;
        }
        if (e.phase !== 'buried' && d < (boss ? 45 : 27))
            hurtPlayer();
        if (!game)
            return;
    }
    for (let s of g.shots) {
        if (!s.enemy && s.homing) {
            let target = r.enemies.filter(e => e.phase !== 'buried' && !s.hitEnemies.includes(e)).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
            if (target && Math.hypot(target.x - s.x, target.y - s.y) < 220) {
                let speed = Math.hypot(s.dx, s.dy), current = Math.atan2(s.dy, s.dx), desired = Math.atan2(target.y - s.y, target.x - s.x), turn = Math.atan2(Math.sin(desired - current), Math.cos(desired - current));
                current += clamp(turn, -2.5 * dt, 2.5 * dt);
                s.dx = Math.cos(current) * speed;
                s.dy = Math.sin(current) * speed;
            }
        }
        s.x += s.dx * dt;
        s.y += s.dy * dt;
        s.life -= dt;
        if (s.returning && s.life <= s.returnAt) {
            s.dx = -s.dx;
            s.dy = -s.dy;
            s.returning = false;
            s.homing = false;
        }
        if (s.x < bounds.l || s.x > bounds.r || s.y < bounds.t || s.y > bounds.b) {
            if (!s.enemy && s.bounces > 0) {
                if (s.x < bounds.l || s.x > bounds.r)
                    s.dx = -s.dx;
                if (s.y < bounds.t || s.y > bounds.b)
                    s.dy = -s.dy;
                s.x = clamp(s.x, bounds.l, bounds.r);
                s.y = clamp(s.y, bounds.t, bounds.b);
                s.bounces--;
            }
            else
                s.life = 0;
        }
        if (!s.enemy) {
            if (!s.spectral)
                for (let rock of r.rocks)
                    if (Math.hypot(s.x - rock.x, s.y - rock.y) < 24)
                        s.life = 0;
            for (let e of r.enemies)
                if (s.life > 0 && e.phase !== 'buried' && !s.hitEnemies.includes(e) && Math.hypot(s.x - e.x, s.y - e.y) < (isBoss(e) ? 35 : 18)) {
                    e.hp -= s.damage;
                    e.hit = .12;
                    s.hitEnemies.push(e);
                    if (s.burst)
                        for (const other of r.enemies)
                            if (other !== e && other.phase !== 'buried' && Math.hypot(other.x - e.x, other.y - e.y) < 65)
                                other.hp -= s.damage * .5;
                    if (!s.pierce)
                        s.life = 0;
                    burst(s.x, s.y, '#a8deeb', 3);
                }
        }
        else if (s.life > 0 && p.orbit && Math.hypot(s.x - (p.x + Math.cos(g.time * 2) * 48), s.y - (p.y + Math.sin(g.time * 2) * 48)) < 19) {
            s.life = 0;
            burst(s.x, s.y, '#dfd0a3', 3);
        }
        else if (s.life > 0 && Math.hypot(s.x - p.x, s.y - p.y) < 18) {
            s.life = 0;
            hurtPlayer();
            if (!game)
                return;
        }
    }
    g.shots = g.shots.filter(s => s.life > 0);
    for (let b of g.bombs) {
        b.t -= dt;
        if (b.t <= 0) {
            burst(b.x, b.y, '#f4b16a', 20);
            revealSecrets(r, b);
            for (let e of r.enemies)
                if (e.phase !== 'buried' && Math.hypot(e.x - b.x, e.y - b.y) < 100)
                    e.hp -= 25;
            r.rocks = r.rocks.filter(o => Math.hypot(o.x - b.x, o.y - b.y) > 100);
            if (Math.hypot(p.x - b.x, p.y - b.y) < 75)
                hurtPlayer();
            if (!game)
                return;
        }
    }
    g.bombs = g.bombs.filter(b => b.t > 0);
    for (let e of r.enemies.filter(e => e.hp <= 0)) {
        burst(e.x, e.y, '#af5144', 12);
        if (e.champion) {
            const variant = Rules.champions[e.champion];
            r.drops.push({ type: variant.reward, ...Rules.pickupPosition(e.x, e.y, p, r.rocks) });
            if (e.champion === 'volatile') {
                for (let i = 0; i < 6; i++) {
                    let angle = i * Math.PI / 3;
                    fire(e.x, e.y, Math.cos(angle) * 175, Math.sin(angle) * 175, true);
                }
                burst(e.x, e.y, variant.color, 14);
            }
        }
    }
    r.enemies = r.enemies.filter(e => e.hp > 0);
    if (!r.clear && r.enemies.length === 0) {
        if (r.type === 'challenge' && r.wave < 3) {
            r.wave++;
            challengeWave(r);
            return;
        }
        r.clear = true;
        p.charge = Math.min(Rules.activeItems[p.active].charges, p.charge + 1);
        if (r.type === 'challenge') {
            g.message = 'CHALLENGE COMPLETE';
            g.messageTime = 2;
        }
        else if (r.type === 'boss') {
            let unlocked = Rules.profileUnlock(g.floor, g.floorRedDamage);
            if (!g.customSeed && unlocked && !profiles[unlocked]) {
                let saved = saveProfile(unlocked);
                g.message = unlocked.toUpperCase() + ' UNLOCKED';
                g.messageTime = 3;
                if (unlockStatus)
                    unlockStatus.textContent = saved ? unlocked.toUpperCase() + ' unlocked and saved in this browser.' : unlocked.toUpperCase() + ' unlocked for this session. Browser storage is unavailable, so it will not persist after reload.';
            }
            r.drops.push({ type: 'upgrade', item: pick(['damage', 'health', 'rate']), x: 430, y: 310 }, { type: g.floor === 6 ? 'victory' : 'hatch', x: 535, y: 310 });
            if (random() < Rules.dealChance(g.floor, g.floorRedDamage)) {
                let type = Rules.rewardRoomType(g.bargainVisited, g.bargainTaken, random()), deal = room(type, r.x, r.y);
                deal.returnRoom = r;
                deal.drops = type === 'sanctuary' ? [{ type: 'upgrade', item: 'dawn', choice: true, x: 360, y: 300 }, { type: 'upgrade', item: 'vigil', choice: true, x: 600, y: 300 }, { type: 'dealExit', x: 480, y: 475 }] : [{ type: 'upgrade', item: 'blood', heartCost: 1, x: 400, y: 300 }, { type: 'upgrade', item: 'homing', heartCost: 2, x: 560, y: 300 }, { type: 'dealExit', x: 480, y: 475 }];
                r.dealRoom = deal;
                r.drops.push({ type: 'dealPortal', x: 480, y: 230 });
            }
        }
        else {
            r.drops.push({ type: pick(['heart', 'bomb', 'coin', 'coin', 'key', 'battery', 'chest', 'goldChest']), x: 480, y: 315 });
            if (random() < .45)
                r.drops.push({ type: 'coin', x: 525, y: 315 });
            if (random() < .25)
                r.drops.push(random() < .5 ? { type: 'card', effect: pick(['fool', 'lovers', 'death']), x: 435, y: 315 } : { type: 'pill', effect: pick(['full health', 'health up', 'health down', 'speed up']), x: 435, y: 315 });
        }
    }
    for (let d of r.drops) {
        if (d.taken)
            continue;
        if (Math.hypot(p.x - d.x, p.y - d.y) < 25) {
            if (d.type === 'heart' && p.hp >= p.maxHp)
                continue;
            if (d.type === 'battery' && p.charge >= Rules.activeItems[p.active].charges)
                continue;
            if ((d.type === 'soul' || d.type === 'black') && p.maxHp + p.shields.reduce((n, h) => n + h.hp, 0) >= 24)
                continue;
            if ((d.type === 'card' || d.type === 'pill') && p.swapDelay > 0)
                continue;
            if (d.type === 'active' && p.activeSwapDelay > 0)
                continue;
            if (d.price && !Rules.buy(d, p)) {
                g.message = 'NOT ENOUGH COINS';
                g.messageTime = 1;
                continue;
            }
            if (d.heartCost && !Rules.payHeartContainers(p, d.heartCost)) {
                g.message = 'NEED MORE HEALTH';
                g.messageTime = 1;
                continue;
            }
            if (d.heartCost)
                g.bargainTaken = true;
            if (d.choice) {
                for (const other of r.drops)
                    if (other.choice)
                        other.taken = true;
            }
            if (d.type === 'active') {
                r.drops.push({ type: 'active', x: d.x, y: d.y, item: p.active, charge: p.charge });
                p.active = d.item;
                p.charge = d.charge ?? Rules.activeItems[d.item].charges;
                p.activeSwapDelay = .6;
                g.message = Rules.activeItems[p.active].name;
                g.messageTime = 2;
                d.taken = true;
                continue;
            }
            if (d.type === 'chest' || d.type === 'goldChest') {
                if (d.type === 'goldChest' && p.keys < 1) {
                    g.message = 'NEED A KEY';
                    g.messageTime = 1;
                    continue;
                }
                if (d.type === 'goldChest')
                    p.keys--;
                let contents = Rules.chestContents(d.type === 'goldChest', random);
                for (let i = 0; i < contents.length; i++) {
                    let drop = { type: contents[i], ...Rules.pickupPosition(d.x + (i - 1) * 48, d.y + 60, p, r.rocks) };
                    if (drop.type === 'upgrade')
                        drop.item = pick(['damage', 'rate', 'speed', 'range', 'health', 'double', 'pierce', 'burst', 'spectral', 'bounce', 'return', 'wisp', 'orbit']);
                    r.drops.push(drop);
                }
                d.taken = true;
                continue;
            }
            if (d.type === 'redChest') {
                let contents = Rules.redChest(random);
                if (contents[0] === 'ambush') {
                    let layout = Rules.roomGeometry(2, p, random);
                    for (const spot of layout.enemies)
                        r.enemies.push(enemy('chaser', spot.x, spot.y));
                    r.clear = false;
                    g.message = 'AN AMBUSH';
                    g.messageTime = 2;
                }
                else
                    for (let i = 0; i < contents.length; i++)
                        r.drops.push({ type: contents[i], x: d.x + (i - 1) * 45, y: d.y + 65 });
                d.taken = true;
                continue;
            }
            if (d.type === 'challengeChest') {
                Rules.apply(d.item, p);
                r.wave = 1;
                challengeWave(r);
                d.taken = true;
                continue;
            }
            if (d.type === 'dealPortal') {
                let target = r.dealRoom;
                enter(target);
                p.x = 480;
                p.y = 420;
                return;
            }
            if (d.type === 'dealExit') {
                let target = r.returnRoom;
                enter(target);
                p.x = 480;
                p.y = 280;
                return;
            }
            if (d.type === 'victory') {
                let seeded = g.customSeed, saved = seeded ? false : saveUnlock();
                game = null;
                show('You found the light.', seeded ? 'The Last Watcher is defeated. Seeded runs do not unlock starting profiles.' : 'The Last Watcher is defeated. The Lantern is unlocked for future runs.', 'Play again');
                if (unlockStatus)
                    unlockStatus.textContent = seeded ? 'Seeded run: no unlocks awarded.' : saved ? 'Lantern unlocked and saved in this browser.' : 'Lantern unlocked for this session. Browser storage is unavailable, so it will not persist after reload.';
                return;
            }
            if (d.type === 'hatch') {
                g.floor++;
                floor();
                p.x = 480;
                p.y = 320;
                return;
            }
            if (d.type === 'battery')
                p.charge = Math.min(Rules.activeItems[p.active].charges, p.charge + 1);
            if (d.type === 'heart')
                p.hp = Math.min(p.maxHp, p.hp + 2);
            if (d.type === 'bomb')
                p.bombs++;
            if (d.type === 'coin')
                p.coins++;
            if (d.type === 'soul' || d.type === 'black')
                Rules.addShield(p, d.type);
            if (d.type === 'card' || d.type === 'pill') {
                if (p.consumable)
                    r.drops.push({ ...p.consumable, x: d.x, y: d.y });
                p.consumable = { type: d.type, effect: d.effect };
                p.swapDelay = .6;
                g.message = d.type.toUpperCase() + ' · ' + d.effect.toUpperCase();
                g.messageTime = 2;
            }
            if (d.type === 'key')
                p.keys++;
            if (d.type === 'upgrade') {
                Rules.apply(d.item, p);
                g.message = ({ double: 'DOUBLE SHOT', pierce: 'PIERCING TEARS', burst: 'SPLASH TEARS', blood: 'BLOOD POWER · DAMAGE UP', homing: 'HOMING TEARS', dawn: 'DAWN HALO · HEALTH + DAMAGE', vigil: 'VIGIL SEAL · SOUL HEARTS + GUARD' })[d.item] || d.item.toUpperCase() + ' UP';
                g.messageTime = 2;
            }
            d.taken = true;
        }
    }
    r.drops = r.drops.filter(d => !d.taken);
    for (let a of g.particles) {
        a.x += a.dx * dt;
        a.y += a.dy * dt;
        a.life -= dt;
    }
    g.particles = g.particles.filter(a => a.life > 0);
    g.messageTime -= dt;
}
function circle(x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function text(t, x, y, size = 16, color = '#e8d7ba', align = 'left') { ctx.fillStyle = color; ctx.font = `${size}px Georgia`; ctx.textAlign = align; ctx.fillText(t, x, y); }
function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#211813';
    ctx.fillRect(0, 0, W, H);
    if (!game)
        return;
    let g = game, r = g.current, p = g.player;
    let palette = ({ BASEMENT: ['#624a39', '#a38668', '#8e7359'], CAVES: ['#424d43', '#778474', '#687666'], DEPTHS: ['#4c394d', '#88758b', '#756277'] })[Rules.stage(g.floor).name];
    if (r.type === 'curse')
        palette = ['#452c38', '#856374', '#6c4959'];
    if (r.type === 'challenge')
        palette = ['#3d3028', '#88705b', '#6c5747'];
    if (r.type === 'sanctuary')
        palette = ['#344852', '#73979c', '#62868b'];
    if (r.type === 'deal')
        palette = ['#352125', '#67434b', '#57383f'];
    ctx.fillStyle = palette[0];
    ctx.fillRect(68, 82, 824, 476);
    ctx.fillStyle = palette[1];
    ctx.fillRect(90, 105, 780, 430);
    ctx.strokeStyle = palette[2];
    ctx.lineWidth = 2;
    for (let x = 105; x < 870; x += 90)
        for (let y = 120; y < 535; y += 70) {
            ctx.strokeRect(x, y, 86, 66);
        }
    for (let [dir, target] of Object.entries(r.doors)) {
        let x = dir === 'left' ? 68 : dir === 'right' ? 866 : 440, y = dir === 'up' ? 82 : dir === 'down' ? 530 : 280, w = dir === 'left' || dir === 'right' ? 26 : 80, h = dir === 'up' || dir === 'down' ? 26 : 80;
        ctx.fillStyle = r.clear ? '#261b16' : '#563529';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = target.type === 'boss' ? '#b9443d' : target.type === 'treasure' ? '#ddbc69' : target.type === 'shop' ? '#9bd3a1' : target.type === 'challenge' ? '#f1a357' : (target.type === 'curse' || r.type === 'curse') ? '#b7669a' : '#c3a184';
        ctx.lineWidth = 4;
        ctx.strokeRect(x, y, w, h);
        if (target.locked && r.clear)
            text('⚿', x + w / 2, y + h / 2 + 6, 20, '#dfc783', 'center');
        if (!r.clear)
            text('×', x + w / 2, y + h / 2 + 6, 24, '#dfb499', 'center');
    }
    for (let rock of r.rocks) {
        ctx.fillStyle = '#625448';
        ctx.beginPath();
        ctx.ellipse(rock.x, rock.y, 24, 20, 0, 0, 7);
        ctx.fill();
        ctx.fillStyle = '#938272';
        ctx.fillRect(rock.x - 11, rock.y - 12, 15, 5);
    }
    for (let d of r.drops) {
        ctx.fillStyle = '#62503e';
        ctx.beginPath();
        ctx.ellipse(d.x, d.y + 13, 21, 7, 0, 0, 7);
        ctx.fill();
        if (d.type === 'chest' || d.type === 'goldChest' || d.type === 'redChest' || d.type === 'challengeChest' || d.type === 'hatch' || d.type === 'victory' || d.type === 'dealPortal' || d.type === 'dealExit') {
            ctx.fillStyle = '#3c261c';
            ctx.fillRect(d.x - 22, d.y - 19, 44, 38);
            ctx.strokeStyle = d.type === 'redChest' ? '#d34d64' : d.type === 'goldChest' ? '#e6c56e' : '#d0ab76';
            ctx.strokeRect(d.x - 22, d.y - 19, 44, 38);
            text(d.type === 'goldChest' ? '⚿' : d.type === 'chest' ? '·' : d.type === 'redChest' ? '?' : d.type === 'challengeChest' ? '⚔' : d.type === 'victory' ? '✦' : d.type === 'dealPortal' ? '◇' : d.type === 'dealExit' ? '↑' : '↓', d.x, d.y + 8, 30, '#eed5ab', 'center');
        }
        else {
            text(({ heart: '♥', bomb: '●', coin: '◉', key: '⚿', upgrade: '✦', soul: '♥', black: '♥', card: '▣', pill: '●', active: '◆', battery: '▣' })[d.type], d.x, d.y + 7, 30, ({ heart: '#cf544d', bomb: '#3a3633', coin: '#f2cf73', key: '#e1dac4', upgrade: '#e5c672', soul: '#9cdcec', black: '#39313f', card: '#e8ddc5', pill: '#ddb1db', active: '#d8aee8', battery: '#f3e48b' })[d.type], 'center');
        }
        if (d.price)
            text('◉ ' + d.price, d.x, d.y + 35, 13, '#ffe5a1', 'center');
        if (d.heartCost)
            text('♥ '.repeat(d.heartCost), d.x, d.y + 35, 15, '#ed8982', 'center');
        if (d.type === 'card' || d.type === 'pill')
            text(d.effect.toUpperCase(), d.x, d.y - 24, 11, '#fff1d6', 'center');
        if (d.type === 'challengeChest')
            text('TAKE ' + d.item.toUpperCase() + ' · 3 WAVES', d.x, d.y - 24, 11, '#fff1d6', 'center');
        if (d.type === 'active')
            text(Rules.activeItems[d.item].name + ' · ' + (d.charge ?? Rules.activeItems[d.item].charges) + '/' + Rules.activeItems[d.item].charges, d.x, d.y - 24, 11, '#fff1d6', 'center');
        if (d.type === 'upgrade')
            text(({ dawn: 'DAWN HALO · HEALTH + DAMAGE', vigil: 'VIGIL SEAL · SOULS + GUARD' })[d.item] || d.item.toUpperCase(), d.x, d.y - 24, 11, '#fff1d6', 'center');
        if (d.choice)
            text('FREE · CHOOSE ONE', d.x, d.y + 35, 11, '#b9f1f4', 'center');
        if (d.type === 'dealPortal')
            text(r.dealRoom.type === 'sanctuary' ? 'SANCTUARY' : 'BARGAIN', d.x, d.y - 28, 11, r.dealRoom.type === 'sanctuary' ? '#b9f1f4' : '#fff1d6', 'center');
    }
    for (let e of r.enemies) {
        let big = isBoss(e);
        circle(e.x, e.y + 9, big ? 36 : 20, '#715647');
        if (e.champion) {
            let variant = Rules.champions[e.champion];
            circle(e.x, e.y, 21, variant.color);
            text(variant.mark, e.x, e.y - 27, 13, variant.color, 'center');
        }
        if (e.phase === 'buried') {
            circle(e.x, e.y, 12, '#544b40');
            continue;
        }
        let colors = { charger: '#d68752', chaser: '#b16f62', spitter: '#a85151', burrower: '#c3a06d', fan: '#795379', boss: '#b16f62', mason: '#87948a', warden: '#795579', watcher: '#c48b86' };
        circle(e.x, e.y, big ? 31 : 17, e.hit ? '#fff1dd' : colors[e.type]);
        circle(e.x - 6, e.y - 4, 3, '#28201b');
        circle(e.x + 6, e.y - 4, 3, '#28201b');
        if (big) {
            ctx.fillStyle = '#38211a';
            ctx.fillRect(325, 555, 310, 9);
            ctx.fillStyle = '#b8483e';
            ctx.fillRect(325, 555, 310 * Math.max(0, e.hp / e.max), 9);
        }
    }
    if (p.wisp) {
        circle(clamp(p.x - 35, bounds.l + 10, bounds.r - 10), clamp(p.y + 30, bounds.t + 10, bounds.b - 10), 11, '#96c8bd');
    }
    if (p.orbit)
        circle(p.x + Math.cos(g.time * 2) * 48, p.y + Math.sin(g.time * 2) * 48, 12, '#e0c887');
    for (let s of g.shots)
        circle(s.x, s.y, s.enemy ? 6 : 7, s.enemy ? '#a52f2a' : s.familiar ? '#96c8bd' : s.spectral ? '#dbc4f2' : '#a7e7ee');
    for (let b of g.bombs) {
        circle(b.x, b.y, 12, '#302b28');
        text('✦', b.x + 8, b.y - 9, 12, '#ffce69');
    }
    if (!p.iframes || Math.floor(p.iframes * 12) % 2) {
        circle(p.x, p.y + 13, 16, '#705345');
        circle(p.x, p.y, 17, '#edc9aa');
        circle(p.x - 6, p.y - 2, 3, '#362b2a');
        circle(p.x + 6, p.y - 2, 3, '#362b2a');
        ctx.fillStyle = '#8bc8d2';
        ctx.fillRect(p.x - 8, p.y + 2, 3, 8);
        ctx.fillRect(p.x + 4, p.y + 2, 3, 8);
    }
    for (let a of g.particles)
        circle(a.x, a.y, 3, a.color);
    text('♥'.repeat(Math.floor(p.hp / 2)) + (p.hp % 2 ? '◐' : ''), 28, 38, 24, '#dd655b');
    let hx = 28 + Math.ceil(p.hp / 2) * 23;
    for (const h of p.shields) {
        text(h.hp === 2 ? '♥' : '◐', hx, 38, 24, h.kind === 'black' ? '#9d8faa' : '#9cdcec');
        hx += 23;
    }
    text(`◉ ${p.coins}   ⚿ ${p.keys}   ● ${p.bombs}`, 28, 66, 16);
    text(`SEED ${g.seed}`, 28, 86, 11, '#e5c798');
    text(`${Rules.activeItems[p.active].name}  ${'▮'.repeat(p.charge)}${'▯'.repeat(Rules.activeItems[p.active].charges - p.charge)}`, W - 25, 38, 13, '#e5c798', 'right');
    text(`${Rules.stage(g.floor).name} ${Rules.stage(g.floor).number}`, W - 25, 64, 14, '#e5c798', 'right');
    if (p.consumable)
        text(`Q: ${p.consumable.type.toUpperCase()} · ${p.consumable.effect.toUpperCase()}`, W - 25, 82, 12, '#e5c798', 'right');
    for (let m of g.rooms) {
        if ((m.type === 'secret' || m.type === 'superSecret') && !m.visited)
            continue;
        if (!m.visited && !Object.values(m.doors).some(n => n.visited))
            continue;
        let x = 790 + m.x * 17, y = 96 + m.y * 12;
        ctx.fillStyle = m === r ? '#f0dfbb' : m.visited ? '#bca88d' : '#67594d';
        ctx.fillRect(x, y, 14, 9);
        if (m.type === 'boss')
            ctx.fillStyle = '#b74c42';
        else if (m.type === 'treasure')
            ctx.fillStyle = '#dfbe69';
        else if (m.type === 'shop')
            ctx.fillStyle = '#9bd3a1';
        else if (m.type === 'challenge')
            ctx.fillStyle = '#f1a357';
        else if (m.type === 'curse')
            ctx.fillStyle = '#b7669a';
        else
            continue;
        ctx.fillRect(x + 5, y + 2, 4, 5);
    }
    if (g.messageTime > 0)
        text(g.message, 480, 145, 21, '#f3dfbf', 'center');
    if (paused) {
        ctx.fillStyle = '#130e0ac9';
        ctx.fillRect(0, 0, W, H);
        text('PAUSED', 480, 300, 38, '#f3dfbf', 'center');
    }
}
function loop(t) { let dt = Math.min(.033, (t - last) / 1000 || 0); last = t; update(dt); draw(); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
start.addEventListener('click', () => { newGame(); setPaused(false); overlay.classList.add('hidden'); canvas.focus(); });
window.addEventListener('keydown', e => { if (guide?.open || ((e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement) && (e.key === ' ' || e.key === 'Enter')))
    return; let k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k))
    e.preventDefault(); if (!e.repeat) {
    if (k === 'e')
        useBomb();
    if (k === ' ')
        useItem();
    if (k === 'q')
        useConsumable();
    if (k === 'p' && game)
        setPaused(!paused, true);
} keys.add(k); });
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => { keys.clear(); if (game)
    setPaused(true); });
