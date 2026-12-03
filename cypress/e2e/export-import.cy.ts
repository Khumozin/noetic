const DOWNLOAD = 'cypress/downloads/new-app.noetic.json';

interface StoredApp {
  id: string;
  homePageId: string | null;
  metadata: { name: string; slug: string };
  apis: { headers: { key: string; value: string }[] }[];
  workflows: unknown[];
}

function seed(mutate?: (apps: StoredApp[]) => void) {
  cy.fixture('dev-app.json').then((apps: StoredApp[]) => {
    mutate?.(apps);
    cy.visit('/pages', {
      onBeforeLoad(win) {
        win.localStorage.setItem('noetic-apps', JSON.stringify(apps));
        win.localStorage.setItem('noetic-app-active-id', apps[0].id);
      },
    });
  });
}

function storedApps(): Cypress.Chainable<StoredApp[]> {
  return cy
    .window()
    .then(win => JSON.parse(win.localStorage.getItem('noetic-apps')!));
}

// Export is a one-click download, like the Import dialog's sibling
function exportApp() {
  cy.get('[data-cy=export-app]').click();
  cy.readFile(DOWNLOAD);
}

function openImport() {
  cy.get('[data-cy=import-app]').click();
  cy.contains('h2', 'Import App Configuration').should('be.visible');
}

// the file input is hidden behind the Upload File button
function uploadFile(contents: string, fileName = 'app.noetic.json') {
  openImport();
  cy.get('[data-cy=import-file]').selectFile(
    {
      contents: Cypress.Buffer.from(contents),
      fileName,
      mimeType: 'application/json',
    },
    { force: true },
  );
}

function pasteJson(text: string) {
  openImport();
  cy.get('[data-cy=import-json]').invoke('val', text).trigger('input');
}

describe('Export / import', () => {
  describe('export', () => {
    it('downloads the app straight away as a versioned JSON file and confirms with a toast', () => {
      seed();

      cy.get('[data-cy=export-app]').click();

      cy.readFile(DOWNLOAD).then(file => {
        expect(file.schemaVersion).to.eq(1);
        expect(file.app.metadata.name).to.eq('Dev App');
      });
      cy.contains('Exported "Dev App"').should('be.visible');
      // no dialog in between
      cy.get('[role=dialog]').should('not.exist');
    });

    it('is an icon button with an accessible name', () => {
      seed();

      cy.get('[data-cy=export-app]')
        .should('have.attr', 'aria-label', 'Export app')
        .and('be.visible');
    });

    it('leaves credential header values out of the file and says so', () => {
      seed(apps => {
        apps[0].apis = [
          {
            id: 'api-1',
            name: 'Secure',
            method: 'GET',
            url: '/x',
            description: '',
            mockResponseJson: '',
            headers: [
              {
                id: 'h1',
                key: 'Authorization',
                value: 'Bearer top-secret-token',
              },
              { id: 'h2', key: 'Accept', value: 'application/json' },
            ],
          } as never,
        ];
      });

      exportApp();

      // Cypress parses .json reads, so compare against the re-serialized file
      cy.readFile(DOWNLOAD).then(file => {
        const text = JSON.stringify(file);
        expect(text).not.to.contain('top-secret-token');
        expect(text).to.contain('application/json');
        expect(text).to.contain('Authorization');
      });
      cy.contains('1 credential header value left blank.').should('be.visible');
    });
  });

  describe('import dialog', () => {
    it('looks like a paste-or-upload dialog with Import disabled until there is a valid app', () => {
      seed();

      openImport();

      cy.contains('Paste app JSON or upload a .json file').should('be.visible');
      cy.contains('button', 'Upload File').should('be.visible');
      cy.get('[data-cy=import-json]')
        .should('have.attr', 'placeholder', 'Paste your app JSON here...')
        .and('have.value', '');
      cy.get('[data-cy=import-confirm]').should('be.disabled');
      cy.get('[data-cy=import-errors]').should('not.exist');
    });

    it('opens from an icon button with an accessible name', () => {
      seed();

      cy.get('[data-cy=import-app]').should(
        'have.attr',
        'aria-label',
        'Import app',
      );
    });

    it('can be cancelled without importing', () => {
      seed();
      exportApp();

      cy.readFile(DOWNLOAD).then(file => pasteJson(JSON.stringify(file)));
      cy.get('[data-cy=import-copy]').should('be.visible');
      cy.contains('button', 'Cancel').click();

      cy.contains('h2', 'Import App Configuration').should('not.exist');
      storedApps().should('have.length', 1);
    });
  });

  describe('importing by pasting', () => {
    it('validates as you paste and shows a green ready-to-import alert', () => {
      seed();
      exportApp();

      cy.readFile(DOWNLOAD).then(file => {
        file.app.id = 'pasted-app';
        pasteJson(JSON.stringify(file));
      });

      cy.get('[data-cy=import-preview]')
        .should('contain', 'Ready to import:')
        .and('contain', 'Dev App')
        .and('contain', 'v1.0.0');
      cy.get('[data-cy=import-confirm]').should('be.enabled').click();

      storedApps().then(apps => {
        expect(apps.map(a => a.id)).to.include('pasted-app');
      });
      cy.contains('Imported "Dev App"').should('be.visible');
      cy.contains('h2', 'Import App Configuration').should('not.exist');
    });

    it('accepts a bare app object without the export envelope', () => {
      seed();
      exportApp();

      cy.readFile(DOWNLOAD).then(file => {
        file.app.id = 'bare-app';
        pasteJson(JSON.stringify(file.app));
      });

      cy.get('[data-cy=import-preview]').should('be.visible');
      cy.get('[data-cy=import-confirm]').should('be.enabled');
    });

    it('shows a red alert for invalid JSON and keeps Import disabled', () => {
      seed();

      pasteJson('{ this is not json');

      cy.get('[data-cy=import-errors]')
        .should('have.attr', 'role', 'alert')
        .and('contain', 'valid JSON');
      cy.get('[data-cy=import-confirm]').should('be.disabled');
      storedApps().should('have.length', 1);
    });

    it('recovers when the pasted text is fixed or cleared', () => {
      seed();

      pasteJson('nope');
      cy.get('[data-cy=import-errors]').should('be.visible');

      cy.get('[data-cy=import-json]').invoke('val', '').trigger('input');
      cy.get('[data-cy=import-errors]').should('not.exist');
      cy.get('[data-cy=import-confirm]').should('be.disabled');
    });

    it('names the offending fields when the shape is wrong', () => {
      seed();

      pasteJson(JSON.stringify({ schemaVersion: 1, app: { id: 5 } }));

      cy.get('[data-cy=import-errors]').should('contain', 'app.id');
    });

    it('refuses a file from a newer format', () => {
      seed();

      pasteJson(JSON.stringify({ schemaVersion: 99, app: {} }));

      cy.get('[data-cy=import-errors]').should('contain', 'newer version');
    });
  });

  describe('importing a file', () => {
    it('loads the file into the textarea, shows its name, and imports it', () => {
      seed();
      exportApp();

      cy.readFile(DOWNLOAD).then(file => {
        file.app.id = 'uploaded-app';
        uploadFile(JSON.stringify(file), 'my-config.json');
      });

      cy.get('[data-cy=import-file-name]').should('contain', 'my-config.json');
      cy.get('[data-cy=import-json]')
        .invoke('val')
        .should('contain', 'uploaded-app');
      cy.get('[data-cy=import-preview]').should('be.visible');
      cy.get('[data-cy=import-confirm]').click();

      storedApps().then(apps => {
        expect(apps.map(a => a.id)).to.include('uploaded-app');
      });
    });

    it('shows what is wrong with a malformed file and changes nothing', () => {
      seed();

      uploadFile('this is not json', 'bad.json');

      cy.get('[data-cy=import-errors]').should('contain', 'valid JSON');
      cy.get('[data-cy=import-confirm]').should('be.disabled');
      cy.get('[data-cy=import-copy]').should('not.exist');
      storedApps().should('have.length', 1);
    });

    it('drops the file name once the text is edited by hand', () => {
      seed();
      exportApp();

      cy.readFile(DOWNLOAD).then(file => {
        uploadFile(JSON.stringify(file), 'x.json');
      });
      cy.get('[data-cy=import-file-name]').should('be.visible');

      cy.get('[data-cy=import-json]').type(' ');

      cy.get('[data-cy=import-file-name]').should('not.exist');
    });
  });

  describe('collisions and references', () => {
    it('round-trips: replacing the app with its own export restores it exactly', () => {
      seed();
      exportApp();
      storedApps().then(before => {
        // change the app after exporting
        cy.visit('/workflows');
        cy.get('[data-cy=add-workflow]').click();
        storedApps()
          .its(0)
          .its('workflows')
          .should('have.length.greaterThan', 0);

        cy.readFile(DOWNLOAD).then(file => {
          pasteJson(JSON.stringify(file));
        });
        cy.get('[data-cy=import-collision]').should('be.visible');
        cy.get('[data-cy=import-replace]').click();

        storedApps().then(after => {
          expect(after).to.have.length(1);
          expect(after[0]).to.deep.eq(before[0]);
        });
      });
    });

    it('imports as a copy and keeps both apps', () => {
      seed();
      exportApp();

      cy.readFile(DOWNLOAD).then(file => pasteJson(JSON.stringify(file)));
      cy.get('[data-cy=import-copy]').click();

      storedApps().then(apps => {
        expect(apps).to.have.length(2);
        expect(apps[1].id).not.to.eq(apps[0].id);
        expect(apps[1].metadata.name).to.eq('Dev App (copy)');
        expect(apps[1].metadata.slug).to.eq('new-app-copy');
      });
    });

    it('does not prompt about a collision for an app that is not here yet', () => {
      seed();
      exportApp();

      cy.readFile(DOWNLOAD).then(file => {
        file.app.id = 'imported-fresh';
        pasteJson(JSON.stringify(file));
      });

      cy.get('[data-cy=import-collision]').should('not.exist');
      cy.get('[data-cy=import-replace]').should('not.exist');
    });

    it('reports dangling references in an amber alert but still lets the user import', () => {
      seed();
      exportApp();

      cy.readFile(DOWNLOAD).then(file => {
        file.app.id = 'has-dangling';
        file.app.homePageId = 'page-that-is-gone';
        pasteJson(JSON.stringify(file));
      });

      cy.get('[data-cy=import-issues]')
        .should('contain', 'The home page')
        .and('contain', 'no longer exists');
      cy.get('[data-cy=import-confirm]').should('be.enabled').click();

      storedApps().then(apps => {
        const imported = apps.find(a => a.id === 'has-dangling')!;
        expect(imported.homePageId).to.eq('page-that-is-gone');
      });
    });
  });
});
