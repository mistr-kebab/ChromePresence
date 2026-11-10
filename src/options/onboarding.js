import { isValidAppId } from '../shared/defaults.js';
import { getSettings, saveSettings } from '../shared/storage.js';

const COMPLETE_KEY = 'onboardingComplete';
const LANGUAGE_KEY = 'onboardingLanguage';
const $ = (id) => document.getElementById(id);

const COPY = {
  en: {
    welcomeEyebrow: 'Welcome',
    welcomeTitle: "Let's get Chrome Presence ready",
    languageTitle: 'Choose your language',
    languageCopy: 'Choose the language for this setup guide. You can run it again from About to change it.',
    languageLabel: 'Language',
    appTitle: 'Connect your Discord application',
    appCopy: 'Create an application in the Discord Developer Portal and paste its Application ID here.',
    appIdLabel: 'Discord Application ID',
    appIdHelp: "Find it on your application's General Information page. It must be 16–22 digits.",
    appIdError: 'Enter an Application ID with 16–22 digits to continue.',
    secretTitle: 'No secret or bot token needed',
    secretCopy: 'Only the public Application ID is used. Never enter your Client Secret or a bot token here.',
    portalLink: 'Open Discord Developer Portal',
    hostTitle: 'Install the local bridge',
    hostCopy: 'The bridge connects Chrome to the Discord desktop app on this computer. Run the installer from the ChromePresence project folder.',
    copyCommand: 'Copy command',
    copied: 'Copied',
    copyFailed: 'Could not copy',
    hostHelp: 'Requires Node.js 18 or newer. After installation, reload Chrome Presence at chrome://extensions.',
    localTitle: 'Your data stays local',
    localCopy: 'The bridge runs on your computer and talks to Discord over its local connection.',
    discordTitle: 'Check Discord and finish',
    discordDesktop: 'Open the Discord desktop app (the browser version is not enough).',
    discordPrivacy: "Allow activity sharing in Discord's Activity Privacy settings.",
    discordStatus: 'Your Discord status must not be Invisible.',
    discordHelp: 'You can adjust what appears on your profile in the Display settings.',
    skip: 'Set up later',
    back: 'Back',
    next: 'Continue',
    finish: 'Finish setup',
    progress: 'Step {current} of {total}',
    saveError: 'Could not save setup. Check your connection and try again.',
  },
  de: {
    welcomeEyebrow: 'Willkommen',
    welcomeTitle: 'Chrome Presence einrichten',
    languageTitle: 'Sprache auswählen',
    languageCopy: 'Wähle die Sprache für diese Einrichtung. Unter „Über“ kannst du den Assistenten erneut starten.',
    languageLabel: 'Sprache',
    appTitle: 'Discord-App verbinden',
    appCopy: 'Erstelle eine App im Discord Developer Portal und füge hier ihre Application ID ein.',
    appIdLabel: 'Discord Application ID',
    appIdHelp: 'Du findest sie unter „General Information“. Sie besteht aus 16–22 Ziffern.',
    appIdError: 'Gib zum Fortfahren eine Application ID mit 16–22 Ziffern ein.',
    secretTitle: 'Kein Secret und kein Bot-Token nötig',
    secretCopy: 'Verwendet wird nur die öffentliche Application ID. Gib hier niemals dein Client Secret oder ein Bot-Token ein.',
    portalLink: 'Discord Developer Portal öffnen',
    hostTitle: 'Lokale Verbindung installieren',
    hostCopy: 'Die lokale Verbindung verknüpft Chrome mit der Discord-Desktop-App auf diesem Computer. Führe den Installer im Projektordner ChromePresence aus.',
    copyCommand: 'Befehl kopieren',
    copied: 'Kopiert',
    copyFailed: 'Kopieren nicht möglich',
    hostHelp: 'Node.js 18 oder neuer wird benötigt. Lade danach Chrome Presence unter chrome://extensions neu.',
    localTitle: 'Deine Daten bleiben lokal',
    localCopy: 'Die Verbindung läuft auf deinem Computer und kommuniziert lokal mit Discord.',
    discordTitle: 'Discord prüfen und abschließen',
    discordDesktop: 'Öffne die Discord-Desktop-App (die Browserversion reicht nicht).',
    discordPrivacy: 'Erlaube die Aktivitätsanzeige in Discord unter „Aktivitätsdatenschutz“.',
    discordStatus: 'Dein Discord-Status darf nicht auf „Unsichtbar“ stehen.',
    discordHelp: 'Was auf deinem Profil erscheint, kannst du später unter „Anzeige“ anpassen.',
    skip: 'Später einrichten',
    back: 'Zurück',
    next: 'Weiter',
    finish: 'Einrichtung beenden',
    progress: 'Schritt {current} von {total}',
    saveError: 'Einrichtung konnte nicht gespeichert werden. Prüfe die Verbindung und versuche es erneut.',
  },
};

export async function initOnboarding({ settings, onSettingsSaved }) {
  const stored = await chrome.storage.local.get([COMPLETE_KEY, LANGUAGE_KEY]);
  if (stored[COMPLETE_KEY]) return;

  const overlay = $('onboarding');
  const languageSelect = $('onboarding-language');
  const appIdInput = $('onboarding-app-id');
  const appIdError = $('onboarding-app-id-error');
  const progress = $('onboarding-progress');
  const progressBar = $('onboarding-progress-bar');
  const steps = [...overlay.querySelectorAll('[data-onboarding-step]')];
  const backButton = $('onboarding-back');
  const nextButton = $('onboarding-next');
  const skipButton = $('onboarding-skip');
  const error = $('onboarding-error');
  const command = $('onboarding-command');
  const copyCommand = $('onboarding-copy-command');
  const platformLabel = $('onboarding-platform-label');
  const isWindows = navigator.userAgent.includes('Windows');
  let currentStep = 0;
  let language = ['de', 'en'].includes(stored[LANGUAGE_KEY])
    ? stored[LANGUAGE_KEY]
    : navigator.language.toLowerCase().startsWith('de')
      ? 'de'
      : 'en';

  appIdInput.value = settings.appId;
  command.textContent = isWindows
    ? '.\\host\\install.cmd'
    : './host/install.sh';
  platformLabel.textContent = isWindows ? 'Windows' : 'Linux / macOS';
  languageSelect.value = language;

  function renderLanguage() {
    const strings = COPY[language];
    for (const element of overlay.querySelectorAll('[data-i18n]')) {
      const key = element.dataset.i18n;
      if (strings[key]) element.textContent = strings[key];
    }
    languageSelect.value = language;
    progress.textContent = strings.progress
      .replace('{current}', String(currentStep + 1))
      .replace('{total}', String(steps.length));
    progressBar.style.width = `${((currentStep + 1) / steps.length) * 100}%`;
    backButton.hidden = currentStep === 0;
    skipButton.hidden = currentStep === steps.length - 1;
    nextButton.textContent = currentStep === steps.length - 1
      ? strings.finish
      : strings.next;
  }

  function renderStep() {
    steps.forEach((step, index) => {
      step.hidden = index !== currentStep;
    });
    error.hidden = true;
    appIdError.hidden = true;
    renderLanguage();
  }

  async function finish({ skip = false } = {}) {
    const appId = appIdInput.value.trim();
    if (appId && isValidAppId(appId)) {
      try {
        const latest = await getSettings();
        const saved = await saveSettings({ ...latest, appId });
        onSettingsSaved?.(saved);
        await chrome.runtime.sendMessage({ type: 'refresh' }).catch(() => {});
      } catch (cause) {
        error.textContent = COPY[language].saveError;
        error.hidden = false;
        console.error('[Chrome Presence] Could not save onboarding', cause);
        return;
      }
    } else if (!skip && currentStep === 1) {
      appIdError.textContent = COPY[language].appIdError;
      appIdError.hidden = false;
      appIdInput.setAttribute('aria-invalid', 'true');
      return;
    }

    await chrome.storage.local.set({
      [COMPLETE_KEY]: true,
      [LANGUAGE_KEY]: language,
    });
    overlay.hidden = true;
    document.body.classList.remove('onboarding-open');
  }

  languageSelect.addEventListener('change', async () => {
    language = languageSelect.value === 'de' ? 'de' : 'en';
    renderLanguage();
    await chrome.storage.local.set({ [LANGUAGE_KEY]: language });
  });

  appIdInput.addEventListener('input', () => {
    appIdInput.removeAttribute('aria-invalid');
    appIdError.hidden = true;
  });

  backButton.addEventListener('click', () => {
    if (currentStep === 0) return;
    currentStep -= 1;
    renderStep();
  });

  nextButton.addEventListener('click', async () => {
    if (currentStep === 1) {
      const appId = appIdInput.value.trim();
      if (!isValidAppId(appId)) {
        appIdError.textContent = COPY[language].appIdError;
        appIdError.hidden = false;
        appIdInput.setAttribute('aria-invalid', 'true');
        appIdInput.focus();
        return;
      }
    }

    if (currentStep === steps.length - 1) {
      await finish();
      return;
    }

    currentStep += 1;
    renderStep();
  });

  skipButton.addEventListener('click', () => finish({ skip: true }));

  overlay.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      finish({ skip: true });
      return;
    }

    if (event.key !== 'Tab') return;
    const focusable = [...overlay.querySelectorAll('button, a[href], input, select')]
      .filter(
        (element) =>
          !element.closest('[hidden]') &&
          !element.disabled &&
          element.tabIndex >= 0,
      );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  });

  copyCommand.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(command.textContent);
      copyCommand.textContent = COPY[language].copied;
    } catch {
      copyCommand.textContent = COPY[language].copyFailed;
    }
    setTimeout(() => {
      copyCommand.textContent = COPY[language].copyCommand;
    }, 1600);
  });

  overlay.hidden = false;
  document.body.classList.add('onboarding-open');
  renderStep();
  const languageControl =
    languageSelect.nextElementSibling?.classList.contains('dselect-button')
      ? languageSelect.nextElementSibling
      : languageSelect;
  languageControl.focus();
}
