// ============================================================
//  overrides.js — تطبيق إعدادات اللوجو/الخلفية/الموسيقى
//  على واجهة شاشة التحميل (React build) بدون إعادة بناء React.
//
//  الطريقة: كل العناصر المخصصة تُضاف خارج شجرة React
//  (في <body>) لتجنّب أي تعارض، والأصل يُخفى بأمان.
// ============================================================
(function () {
    'use strict';

    var STYLE_ID = 'core-loading-style';
    var LAYER_ID = 'core-loading-custom-bg';
    var LOGO_VIDEO_ID = 'core-loading-logo-video';

    var styleParts = { bg: '', logo: '' };
    var lastApplied = '';
    var slideTimer = null;
    var logoPositionTimer = null;

    var log = function () {
        if (window.__coreLoadingDebug) {
            console.log.apply(console, ['[loading-overrides]'].concat([].slice.call(arguments)));
        }
    };

    // ---------------- أدوات ----------------
    function ensureStyle() {
        var el = document.getElementById(STYLE_ID);
        if (!el) {
            el = document.createElement('style');
            el.id = STYLE_ID;
            document.head.appendChild(el);
        }
        return el;
    }

    function refreshStyle() {
        ensureStyle().textContent = styleParts.bg + styleParts.logo;
    }

    function ensureLayer() {
        var el = document.getElementById(LAYER_ID);
        if (!el) {
            el = document.createElement('div');
            el.id = LAYER_ID;
            el.setAttribute('aria-hidden', 'true');
            el.style.cssText =
                'position:fixed;inset:0;z-index:0;overflow:hidden;pointer-events:none;background:#000';
            document.body.insertBefore(el, document.body.firstChild);
        }
        return el;
    }

    function clearLayer() {
        var el = document.getElementById(LAYER_ID);
        if (el) {
            el.innerHTML = '';
            el.style.display = 'none';
        }
        if (slideTimer) {
            clearInterval(slideTimer);
            slideTimer = null;
        }
    }

    // ينتظر ظهور عنصر ثم ينفّذ (لأن React يرسم بعد التحميل)
    function when(selector, callback, timeoutMs) {
        var started = Date.now();
        var timer = setInterval(function () {
            var el = document.querySelector(selector);
            if (el) {
                clearInterval(timer);
                callback(el);
                return;
            }
            if (Date.now() - started > (timeoutMs || 15000)) clearInterval(timer);
        }, 200);
        var immediate = document.querySelector(selector);
        if (immediate) {
            clearInterval(timer);
            callback(immediate);
        }
    }

    // ---------------- الخلفية ----------------
    function buildSlideshow(layer, paths, intervalMs) {
        layer.innerHTML = '';
        var slides = paths.map(function (src, index) {
            var img = document.createElement('img');
            img.src = src;
            img.alt = '';
            img.style.cssText =
                'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;' +
                'transition:opacity 1.6s ease-in-out;opacity:' + (index === 0 ? '1' : '0');
            layer.appendChild(img);
            return img;
        });
        var current = 0;
        if (slideTimer) clearInterval(slideTimer);
        slideTimer = setInterval(function () {
            slides[current].style.opacity = '0';
            current = (current + 1) % slides.length;
            slides[current].style.opacity = '1';
        }, intervalMs);
    }

    function buildBackground(layer, bg) {
        layer.style.display = 'block';
        if (slideTimer) {
            clearInterval(slideTimer);
            slideTimer = null;
        }
        layer.innerHTML = '';

        var paths = (Array.isArray(bg.paths) && bg.paths.length)
            ? bg.paths
            : (bg.path ? [bg.path] : []);

        if (!paths.length) return;

        if (bg.type === 'video') {
            var video = document.createElement('video');
            video.src = paths[0];
            video.autoplay = true;
            video.loop = bg.videoLoop !== false;
            video.muted = bg.videoMuted !== false;
            video.playsInline = true;
            video.setAttribute('playsinline', '');
            video.style.cssText =
                'position:absolute;inset:0;width:100%;height:100%;object-fit:cover';
            layer.appendChild(video);
            try {
                var pending = video.play();
                if (pending && pending.catch) pending.catch(function () {});
            } catch (e) {}
            return;
        }

        if (paths.length === 1) {
            var img = document.createElement('img');
            img.src = paths[0];
            img.alt = '';
            img.style.cssText =
                'position:absolute;inset:0;width:100%;height:100%;object-fit:cover';
            layer.appendChild(img);
            return;
        }

        buildSlideshow(layer, paths, bg.intervalMs || 7800);
    }

    // ---------------- اللوجو ----------------
    function removeLogoVideo() {
        var video = document.getElementById(LOGO_VIDEO_ID);
        if (video) {
            try { video.pause(); } catch (e) {}
            if (video.parentNode) video.parentNode.removeChild(video);
        }
        if (logoPositionTimer) {
            clearInterval(logoPositionTimer);
            logoPositionTimer = null;
        }
    }

    function positionLogoVideo(video, img) {
        var rect = img.getBoundingClientRect();
        if (!rect || rect.width < 2 || rect.height < 2) return;
        video.style.width = rect.width + 'px';
        video.style.height = rect.height + 'px';
        video.style.left = rect.left + 'px';
        video.style.top = rect.top + 'px';
    }

    function applyLogo(img, logo) {
        // إخفاء اللوجو تمامًا
        if (logo.enabled === false) {
            img.style.visibility = 'hidden';
            styleParts.logo = '';
            refreshStyle();
            removeLogoVideo();
            return;
        }

        // لا يوجد مسار مخصص: اللوجو الأصلي
        if (!logo.path) {
            img.style.visibility = '';
            if (logo.alt) img.alt = logo.alt;
            styleParts.logo = '';
            refreshStyle();
            removeLogoVideo();
            return;
        }

        // لوجو فيديو
        if (logo.type === 'video') {
            img.style.visibility = 'hidden';
            if (logo.alt) img.alt = logo.alt;

            var video = document.getElementById(LOGO_VIDEO_ID);
            if (!video) {
                video = document.createElement('video');
                video.id = LOGO_VIDEO_ID;
                video.autoplay = true;
                video.playsInline = true;
                video.setAttribute('playsinline', '');
                video.muted = logo.videoMuted !== false;
                video.loop = logo.videoLoop !== false;
                video.style.cssText =
                    'position:fixed;object-fit:contain;pointer-events:none;z-index:3;' +
                    'filter:drop-shadow(0 18px 38px rgba(0,0,0,.65))';
                document.body.appendChild(video);
                window.addEventListener('resize', function () { positionLogoVideo(video, img); });
                logoPositionTimer = setInterval(function () { positionLogoVideo(video, img); }, 800);
            }
            if (video.getAttribute('src') !== logo.path) {
                video.src = logo.path;
                try {
                    var pending = video.play();
                    if (pending && pending.catch) pending.catch(function () {});
                } catch (e) {}
            }
            if (logo.width > 0) {
                video.style.width = logo.width + 'px';
                video.style.height = 'auto';
            }
            positionLogoVideo(video, img);
            return;
        }

        // لوجو صورة
        removeLogoVideo();
        img.style.visibility = '';
        if (img.getAttribute('src') !== logo.path) img.src = logo.path;
        if (logo.alt) img.alt = logo.alt;
        if (logo.width > 0) {
            img.style.width = logo.width + 'px';
            img.style.height = 'auto';
            img.style.inlineSize = logo.width + 'px';
            img.style.blockSize = 'auto';
        }
    }

    // ---------------- الصوت ----------------
    function retargetAudio(audio) {
        var instances = window.__coreAudioInstances || [];
        var volume = (audio.volume === null || audio.volume === undefined)
            ? null
            : Math.min(1, Math.max(0, audio.volume / 100));

        instances.forEach(function (element) {
            try {
                element.pause();
                element.src = audio.path;
                if (volume !== null) element.volume = volume;
                element.load();
            } catch (e) {}
        });
    }

    // ---------------- التطبيق ----------------
    function apply(cfg) {
        if (!cfg || typeof cfg !== 'object') return;

        var signature;
        try { signature = JSON.stringify(cfg); } catch (e) { signature = ''; }
        if (signature && signature === lastApplied) {
            window.__coreLoadingConfigReady = true;
            return;
        }
        lastApplied = signature;

        var bg = cfg.background || {};
        var logo = cfg.logo || {};
        var audio = cfg.audio || {};

        var hasPaths = (Array.isArray(bg.paths) && bg.paths.length > 0) || !!bg.path;
        var customBg = bg.enabled !== false && hasPaths;

        if (customBg) {
            var darken = (typeof bg.darken === 'number') ? bg.darken : 1;
            styleParts.bg =
                '.hm-bg__slide{display:none!important}' +
                '.hm-bg{background:transparent!important}' +
                '.hm-bg__veil{opacity:' + darken + '!important}';
            refreshStyle();
            buildBackground(ensureLayer(), bg);
        } else {
            styleParts.bg = '';
            refreshStyle();
            clearLayer();
        }

        // اللوجو يُطبَّق بعد رسم React
        when('.hm-brand__logo', function (img) { applyLogo(img, logo); });

        // الصوت يُعاد توجيهه قبل الإذن بالتشغيل
        if (audio.path) retargetAudio(audio);

        window.__coreLoadingConfigReady = true;
        log('config applied', cfg);
    }

    // تُستدعى من index.html عند وصول رسالة الإعدادات
    window.__coreApplyLoadingConfig = apply;

    // في حال وصلت الإعدادات قبل تحميل هذا الملف
    if (window.__coreLoadingConfig) apply(window.__coreLoadingConfig);
})();