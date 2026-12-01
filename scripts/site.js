/*
 * Theme, scroll-to-top button and footer year.
 * Loaded in <head> without defer so the theme is set before the first paint.
 */
(() => {
    const STORAGE_KEY = "theme";
    const root = document.documentElement;
    const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const applyTheme = (theme) => {
        root.dataset.theme = theme;
        root.style.colorScheme = theme;
    };

    const initialTheme = () => {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved === "dark" || saved === "light") {
            return saved;
        }
        return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    };

    applyTheme(initialTheme());

    const initThemeToggle = () => {
        const toggle = document.getElementById("theme-toggle");
        if (!toggle) {
            return;
        }

        const label = () => {
            const dark = root.dataset.theme === "dark";
            toggle.textContent = dark ? "Dark" : "Light";
            toggle.setAttribute("aria-label", `Switch to ${dark ? "light" : "dark"} theme`);
        };

        toggle.addEventListener("click", () => {
            const update = () => {
                applyTheme(root.dataset.theme === "dark" ? "light" : "dark");
                localStorage.setItem(STORAGE_KEY, root.dataset.theme);
                label();
            };

            if (typeof document.startViewTransition === "function" && !reducedMotion()) {
                document.startViewTransition(update);
            } else {
                update();
            }
        });

        label();
    };

    const initScrollToTop = () => {
        const button = document.createElement("button");
        button.className = "scroll-to-top";
        button.type = "button";
        button.textContent = "Top";
        button.setAttribute("aria-label", "Scroll to top");
        document.body.appendChild(button);

        const onScroll = () => button.classList.toggle("visible", window.scrollY > 360);
        window.addEventListener("scroll", onScroll, { passive: true });
        onScroll();

        button.addEventListener("click", () => {
            window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
        });
    };

    window.addEventListener("DOMContentLoaded", () => {
        initThemeToggle();
        initScrollToTop();

        const year = document.getElementById("copyright-year");
        if (year) {
            year.textContent = String(new Date().getFullYear());
        }
    });
})();
