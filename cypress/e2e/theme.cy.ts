const KEY = 'noetic-theme';

interface FakeOs {
  /** Simulates the user flipping their OS between light and dark. */
  setDark(dark: boolean): void;
}
type ThemeWindow = Cypress.AUTWindow & { __os?: FakeOs };

/**
 * Loads a route with a controllable stand-in for the OS dark-mode setting
 * (Electron can't emulate it), optionally with a saved theme preference.
 */
function visit(
  options: { saved?: string; osDark?: boolean; path?: string } = {},
) {
  const { saved, osDark = false, path = '/pages' } = options;
  cy.fixture('dev-app.json').then(apps => {
    cy.visit(path, {
      onBeforeLoad(win: ThemeWindow) {
        win.localStorage.setItem('noetic-apps', JSON.stringify(apps));
        win.localStorage.setItem('noetic-app-active-id', apps[0].id);
        if (saved !== undefined) win.localStorage.setItem(KEY, saved);

        let dark = osDark;
        const listeners = new Set<(e: { matches: boolean }) => void>();
        Object.defineProperty(win, 'matchMedia', {
          configurable: true,
          value: (query: string) => ({
            get matches() {
              return query.includes('dark') && dark;
            },
            media: query,
            addEventListener: (
              _: string,
              cb: (e: { matches: boolean }) => void,
            ) => listeners.add(cb),
            removeEventListener: (
              _: string,
              cb: (e: { matches: boolean }) => void,
            ) => listeners.delete(cb),
          }),
        });
        win.__os = {
          setDark(next) {
            dark = next;
            listeners.forEach(l => l({ matches: next }));
          },
        };
      },
    });
  });
}

const html = () => cy.get('html');
const toggle = () => cy.get('[data-cy=theme-toggle]');
const choose = (value: 'light' | 'dark' | 'system') => {
  toggle().click();
  cy.get(`[data-cy=theme-${value}]`).click();
};
const saved = () => cy.window().then(win => win.localStorage.getItem(KEY));

describe('Theme', () => {
  describe('the first visit', () => {
    it('follows a light OS', () => {
      visit({ osDark: false });

      html().should('not.have.class', 'dark');
      toggle().should('have.attr', 'aria-label', 'Theme: System');
    });

    it('follows a dark OS', () => {
      visit({ osDark: true });

      html().should('have.class', 'dark');
      toggle().should('have.attr', 'aria-label', 'Theme: System');
    });

    it('ignores a saved value it does not recognise', () => {
      visit({ saved: 'purple', osDark: true });

      html().should('have.class', 'dark');
      toggle().should('have.attr', 'aria-label', 'Theme: System');
    });
  });

  describe('the toggle', () => {
    beforeEach(() => visit({ osDark: false }));

    it('is a labelled icon button that opens a Light / Dark / System menu', () => {
      toggle().should('be.visible').click();

      cy.get('[role=menuitemradio]').should('have.length', 3);
      cy.get('[data-cy=theme-light]').should('contain', 'Light');
      cy.get('[data-cy=theme-dark]').should('contain', 'Dark');
      cy.get('[data-cy=theme-system]').should('contain', 'System');
    });

    it('marks the current choice as checked', () => {
      toggle().click();

      cy.get('[data-cy=theme-system]').should(
        'have.attr',
        'aria-checked',
        'true',
      );
      cy.get('[data-cy=theme-dark]').should(
        'have.attr',
        'aria-checked',
        'false',
      );
    });

    it('switches to dark and applies it straight away', () => {
      choose('dark');

      html().should('have.class', 'dark');
      toggle().should('have.attr', 'aria-label', 'Theme: Dark');
      saved().should('eq', 'dark');
    });

    it('really changes the colours, not just the class', () => {
      html().then($el => {
        const light = getComputedStyle($el[0])
          .getPropertyValue('--background')
          .trim();

        choose('dark');

        html().should($dark => {
          const dark = getComputedStyle($dark[0])
            .getPropertyValue('--background')
            .trim();
          expect(dark).not.to.eq(light);
          expect(getComputedStyle($dark[0]).colorScheme).to.eq('dark');
        });
      });
    });

    it('switches back to light', () => {
      choose('dark');
      html().should('have.class', 'dark');

      choose('light');

      html().should('not.have.class', 'dark');
      toggle().should('have.attr', 'aria-label', 'Theme: Light');
      saved().should('eq', 'light');
    });

    it('opens from the keyboard, with real buttons as its items', () => {
      // ArrowDown is the standard key to open a menu button. (Selecting by
      // keyboard is left to the browser: Cypress's synthetic key events
      // can't drive the CDK menu's focus handling faithfully.)
      toggle().focus().type('{downarrow}');

      cy.get('[role=menuitemradio]')
        .should('have.length', 3)
        .each($item => expect($item.prop('tagName')).to.eq('BUTTON'));
    });

    it('also opens with Space', () => {
      toggle().focus().type(' ');

      cy.get('[role=menuitemradio]').should('have.length', 3);
    });

    it('closes the menu after a choice', () => {
      choose('dark');

      cy.get('[role=menuitemradio]').should('not.exist');
    });
  });

  describe('persistence', () => {
    it('keeps a chosen theme across a reload', () => {
      visit({ osDark: false });
      choose('dark');
      html().should('have.class', 'dark');

      cy.reload();

      html().should('have.class', 'dark');
      toggle().should('have.attr', 'aria-label', 'Theme: Dark');
    });

    it('keeps a chosen light theme even when the OS is dark', () => {
      visit({ osDark: true });
      html().should('have.class', 'dark');
      choose('light');

      cy.reload();

      html().should('not.have.class', 'dark');
    });

    it('applies the saved theme on every page', () => {
      visit({ saved: 'dark', path: '/apps' });
      html().should('have.class', 'dark');

      for (const path of ['/pages', '/workflows', '/routes', '/builder']) {
        cy.visit(path);
        html().should('have.class', 'dark');
      }
    });
  });

  describe('a saved choice beats the OS', () => {
    it('stays light on a dark OS when light is saved', () => {
      visit({ saved: 'light', osDark: true });

      html().should('not.have.class', 'dark');
    });

    it('stays dark on a light OS when dark is saved', () => {
      visit({ saved: 'dark', osDark: false });

      html().should('have.class', 'dark');
    });
  });

  describe('following the OS', () => {
    it('switches live when the OS changes while on System', () => {
      visit({ osDark: false });
      html().should('not.have.class', 'dark');

      cy.window().then((win: ThemeWindow) => win.__os!.setDark(true));
      html().should('have.class', 'dark');

      cy.window().then((win: ThemeWindow) => win.__os!.setDark(false));
      html().should('not.have.class', 'dark');
    });

    it('ignores OS changes once the user chose a theme', () => {
      visit({ osDark: false });
      choose('light');

      cy.window().then((win: ThemeWindow) => win.__os!.setDark(true));

      html().should('not.have.class', 'dark');
    });

    it('starts following the OS again after choosing System', () => {
      visit({ saved: 'light', osDark: true });
      html().should('not.have.class', 'dark');

      choose('system');

      html().should('have.class', 'dark');
      saved().should('eq', 'system');
    });
  });

  describe('no flash of the wrong theme', () => {
    it('applies a saved dark theme before the app has even loaded', () => {
      // with every script blocked, only the inline script in index.html runs
      cy.intercept('GET', '**/*.js', { body: '' });

      visit({ saved: 'dark' });

      html().should('have.class', 'dark');
    });

    it('applies a dark OS before the app has even loaded', () => {
      cy.intercept('GET', '**/*.js', { body: '' });

      visit({ osDark: true });

      html().should('have.class', 'dark');
    });

    it('leaves light alone before the app has even loaded', () => {
      cy.intercept('GET', '**/*.js', { body: '' });

      visit({ saved: 'light', osDark: true });

      html().should('not.have.class', 'dark');
    });
  });
});
