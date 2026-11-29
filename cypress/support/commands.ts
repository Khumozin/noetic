// Angular CDK drag-drop listens for real Pointer Events (not the native
// HTML5 drag-and-drop API, and not plain mouse events either when the
// browser supports the Pointer Events API, which headless Electron does).
// This simulates the pointerdown -> pointermove(s) -> pointerup sequence
// CDK expects, moving in small steps so it clears CDK's drag-start
// distance threshold.
Cypress.Commands.add(
  'dragTo',
  { prevSubject: 'element' },
  (subject: JQuery<HTMLElement>, target: string) => {
    const mouseEvent = (x: number, y: number, buttons: number) => ({
      button: 0,
      which: 1,
      buttons,
      clientX: x,
      clientY: y,
      pageX: x,
      pageY: y,
      bubbles: true,
      cancelable: true,
      force: true,
    });

    const source = subject[0];
    const sourceRect = source.getBoundingClientRect();
    const from = {
      x: sourceRect.left + sourceRect.width / 2,
      y: sourceRect.top + sourceRect.height / 2,
    };

    cy.wrap(source).trigger('mousedown', mouseEvent(from.x, from.y, 1));

    cy.get(target).then($target => {
      const targetRect = $target[0].getBoundingClientRect();
      const to = {
        x: targetRect.left + targetRect.width / 2,
        y: targetRect.top + targetRect.height / 2,
      };
      const steps = 10;

      for (let i = 1; i <= steps; i++) {
        const x = from.x + ((to.x - from.x) * i) / steps;
        const y = from.y + ((to.y - from.y) * i) / steps;
        cy.wrap(source).trigger('mousemove', mouseEvent(x, y, 1));
      }

      cy.wrap(source).trigger('mousemove', mouseEvent(to.x, to.y, 1));
      cy.wrap(source).trigger('mouseup', mouseEvent(to.x, to.y, 0));
    });
  },
);

declare global {
  namespace Cypress {
    interface Chainable {
      /** Drags the subject onto `target` via CDK's pointer-event protocol. */
      dragTo(target: string): Chainable<JQuery<HTMLElement>>;
    }
  }
}

export {};
