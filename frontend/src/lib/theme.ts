export const themeStorageKey = "wastewise-theme";

const themeListeners = new Set<() => void>();

export function subscribeToTheme(listener: () => void) {
	themeListeners.add(listener);
	return () => themeListeners.delete(listener);
}

export function getThemeSnapshot() {
	return document.documentElement.classList.contains("dark");
}

export function getServerThemeSnapshot() {
	return false;
}

export function notifyThemeChange() {
	themeListeners.forEach((listener) => listener());
}

export const themeInitializationScript = `(() => {
	const storedTheme = window.localStorage.getItem("${themeStorageKey}");
	const isDark =
		storedTheme === "dark" ||
		(storedTheme !== "light" &&
			window.matchMedia("(prefers-color-scheme: dark)").matches);

	document.documentElement.classList.toggle("dark", isDark);
	document.documentElement.style.colorScheme = isDark ? "dark" : "light";
})();`;
