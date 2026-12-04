// ============================================================
//  منطق العميل (Client Script) - شاشة التحميل
//  وفق معايير HM UI Design System (JavaScript فقط)
// ============================================================

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// 2026-10-30: F8 debug logs off (owner request). Set true to debug the loadscreen.
const core_LOADING_DEBUG = false;
const log = (...args) => { if (core_LOADING_DEBUG) console.log('[loading]', ...args); };
const errText = (error) => (error && error.message) ? error.message : String(error);

log('client script started');

// 2026-11-08: per-player language for the loading screen. The bridge is
// asked first; the convar keeps a sane default if the page loads before it.
const core_LOADING_LOCALES = {
    ar: {
        'اضغط M لإغلاق الصوت': 'اضغط M لإغلاق الصوت',
        'اضغط M لتشغيل الصوت': 'اضغط M لتشغيل الصوت',
        'جاري التحميل...': 'جاري التحميل...',
        'يتطلب تشغيل هذه الشاشة تمكين JavaScript.': 'يتطلب تشغيل هذه الشاشة تمكين JavaScript.',
    },
    en: {
        'اضغط M لإغلاق الصوت': 'Press M to mute',
        'اضغط M لتشغيل الصوت': 'Press M to unmute',
        'جاري التحميل...': 'Loading...',
        'يتطلب تشغيل هذه الشاشة تمكين JavaScript.': 'This screen requires JavaScript to be enabled.',
    },
};

const currentLanguage = () => {
    try {
        const code = exports.bridge.getClientLocaleLanguage();
        if (code === 'ar' || code === 'en') return code;
    } catch (e) { /* bridge not ready yet */ }
    try {
        const code = GetConvar('locale:language', 'ar');
        if (code === 'ar' || code === 'en') return code;
    } catch (e) { /* convar unavailable */ }
    return 'ar';
};

const str = (value) => (typeof value === 'string' ? value.trim() : '');
const num = (value, fallback) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};

// يحوّل إعدادات Config إلى كائن آمن تُستهلكه الواجهة (بدون undefined).
const buildVisualConfig = () => {
    const cfg = (typeof Config === 'object' && Config) ? Config : {};
    const logo = cfg.Logo || {};
    const background = cfg.Background || {};
    const audio = cfg.Audio || {};

    const paths = Array.isArray(background.Paths)
        ? background.Paths.map(str).filter((path) => path.length > 0)
        : [];

    return {
        logo: {
            enabled: logo.Enabled !== false,
            type: logo.Type === 'video' ? 'video' : 'image',
            path: str(logo.Path),
            alt: str(logo.Alt),
            width: Math.max(0, num(logo.Width, 0)),
            videoMuted: logo.VideoMuted !== false,
            videoLoop: logo.VideoLoop !== false,
        },
        background: {
            enabled: background.Enabled !== false,
            type: background.Type === 'video' ? 'video' : 'image',
            path: str(background.Path),
            paths,
            intervalMs: Math.max(1500, num(background.IntervalMs, 7800)),
            videoMuted: background.VideoMuted !== false,
            videoLoop: background.VideoLoop !== false,
            darken: Math.min(1, Math.max(0, num(background.Darken, 1))),
        },
        audio: {
            path: str(audio.Path),
            volume: (audio.Volume === null || audio.Volume === undefined)
                ? null
                : Math.min(100, Math.max(0, num(audio.Volume, 0))),
        },
    };
};

const buildPayload = () => {
    const lang = currentLanguage();
    return {
        volume: num(Config.AudioVolume, 30),
        keyHint: lang === 'en' ? 'Press M to mute' : (str(Config.KeyHint) || 'اضغط M لإغلاق الصوت'),
        localePack: {
            lang,
            ar: core_LOADING_LOCALES.ar,
            en: core_LOADING_LOCALES.en,
        },
        // خيارات اللوجو/الخلفية/الموسيقى — تُطبّقها الواجهة فورًا
        config: buildVisualConfig(),
    };
};

(async () => {
    for (let i = 0; i < 3; i++) {
        await delay(1000);
        try {
            SendLoadingScreenMessage(JSON.stringify(buildPayload()));
            log('config payload sent #' + (i + 1));
        } catch (e) {
            log('SendLoadingScreenMessage failed:', errText(e));
        }
    }
})();

try {
    log('core_joinqueue state:', GetResourceState('core_joinqueue'));
} catch (e) {
    log('GetResourceState unavailable:', errText(e));
}

let shutdownDone = false;
let reappearWatchStarted = false;

// 2026-10-27: while the world streams after spawn, FiveM can bring the
// manual loadscreen NUI back for a moment (players see it "flash again" when
// entering). Poll the native and shut it down again the instant it re-appears.
function watchForLoadscreenReappear() {
    if (reappearWatchStarted) return;
    reappearWatchStarted = true;
    const startedWatch = Date.now();
    const watch = setInterval(() => {
        if (Date.now() - startedWatch > 180000) {
            clearInterval(watch);
            return;
        }
        let active = false;
        try { active = GetIsLoadingScreenActive() === 1; } catch (e) { return; }
        if (!active) return;
        try {
            ShutdownLoadingScreen();
            ShutdownLoadingScreenNui();
            log('loadscreen re-appeared after shutdown - closed again');
        } catch (e) {}
    }, 500);
}

function closeLoadscreen(reason) {
    if (shutdownDone) return;
    shutdownDone = true;
    log('shutdown requested:', reason);
    try {
        ShutdownLoadingScreen();
        log('ShutdownLoadingScreen called');
    } catch (e) {
        log('ShutdownLoadingScreen failed:', errText(e));
    }
    try {
        ShutdownLoadingScreenNui();
        log('ShutdownLoadingScreenNui called');
    } catch (e) {
        log('ShutdownLoadingScreenNui failed:', errText(e));
    }
    // 2026-09-21: shutdown resets NUI focus globally. If identity is
    // open, it must reclaim focus instantly (not up to 500ms later).
    try { emit('loading:shutdownDone'); } catch (e) {}
    setTimeout(watchForLoadscreenReappear, 1000);
}

// Resource restarted while the player is already in the world: the loadscreen
// NUI comes back with the restart, so drop it immediately instead of waiting
// half a second for the watchdog.
try {
    if (NetworkIsSessionStarted() && IsPlayerPlaying(PlayerId())) {
        closeLoadscreen('already-playing-at-start');
    }
} catch (e) {}

// The cinematic loadscreen must never sit on top of character creation.
on('Identity:formOpened', () => closeLoadscreen('identity-form-opened'));
on('CORE.Charcreator:Open', () => closeLoadscreen('charcreator-open'));
on('esx:playerLoaded', () => closeLoadscreen('player-loaded'));

let hjqLoadingDone = false;
on('joinqueue:loadingDone', () => {
    hjqLoadingDone = true;
    log('joinqueue:loadingDone received');
});

on('playerSpawned', () => {
    log('playerSpawned event');
    closeLoadscreen('playerSpawned');
});

// شبكة أمان: لو المورد اتعمله restart بعد دخول اللاعب أو ضاع حدث
// playerSpawned، الشاشة كانت تفضل شغالة للأبد. نتأكد دورياً إن اللاعب
// دخل الجيم فعلاً ونقفل، مع برنت واضح في F8 لكل تغيير حالة.
const startedAt = Date.now();
let lastState = '';

const watchdog = setInterval(() => {
    let sessionStarted = false;
    let playing = false;
    try { sessionStarted = NetworkIsSessionStarted() === true; } catch (e) {}
    try { playing = IsPlayerPlaying(PlayerId()) === true; } catch (e) {}

    const state = 'session=' + sessionStarted + ' playing=' + playing + ' joinqueue=' + hjqLoadingDone;
    if (state !== lastState) {
        lastState = state;
        log('watchdog', state);
    }

    if (playing || hjqLoadingDone) {
        clearInterval(watchdog);
        closeLoadscreen(playing ? 'player-playing' : 'joinqueue-done');
        return;
    }

    const elapsed = Date.now() - startedAt;
    if ((sessionStarted && elapsed > 120000) || elapsed > 300000) {
        clearInterval(watchdog);
        closeLoadscreen(sessionStarted ? 'hard-timeout-120s' : 'hard-timeout-300s');
    }
}, 500);
