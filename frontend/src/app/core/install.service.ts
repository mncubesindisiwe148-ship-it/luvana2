import { Injectable, signal } from '@angular/core';

interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type Platform = 'ios' | 'android' | 'desktop';

/** Knows whether Luvana can be installed from this browser, and does it when the browser allows one tap. */
@Injectable({ providedIn: 'root' })
export class InstallService {
  readonly platform: Platform = this.detect();
  /** True once the browser has offered a one-tap install (Android Chrome and similar). */
  readonly canPrompt = signal(!!this.deferred());
  /** True when Luvana is already running as an installed app. */
  readonly installed = signal(this.isStandalone());

  constructor() {
    window.addEventListener('lv-install-ready', () => this.canPrompt.set(true));
    window.addEventListener('lv-installed', () => {
      this.canPrompt.set(false);
      this.installed.set(true);
    });
  }

  /** Shows the browser's install window. Returns false when the browser has no one-tap install to offer. */
  async install(): Promise<boolean> {
    const e = this.deferred();
    if (!e) {
      return false;
    }
    await e.prompt();
    const choice = await e.userChoice;
    (window as unknown as { __lvInstall?: Event }).__lvInstall = undefined;
    this.canPrompt.set(false);
    return choice.outcome === 'accepted';
  }

  private deferred(): InstallEvent | undefined {
    return (window as unknown as { __lvInstall?: InstallEvent }).__lvInstall;
  }

  private isStandalone(): boolean {
    const nav = navigator as Navigator & { standalone?: boolean };
    return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
  }

  private detect(): Platform {
    const ua = navigator.userAgent || '';
    const iPadOs = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
    if (/iPhone|iPad|iPod/.test(ua) || iPadOs) {
      return 'ios';
    }
    if (/Android/.test(ua)) {
      return 'android';
    }
    return 'desktop';
  }
}
