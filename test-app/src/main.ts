import "./styles/reset.css";
import "./styles/theme.lass";
import "./styles/preamble-test.lass";
import "./styles/with-imports.lass";
import "./styles/universal-mustache.lass";
import styles from "./styles/component.module.lass";

// Story 2.6: Module Graph Integration Demo
import "./styles/module-graph-demo.lass";

document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
  <h1>Lass Test App</h1>
  <p>This page confirms the Lass toolchain is working.</p>

  <article class="${styles.container}">
    <div class="${styles.title}">Import Status</div>
    <dl>
      <dt>reset.css</dt><dd class="css-imported"></dd>
      <dt>theme.lass</dt><dd class="lass-imported"></dd>
      <dt>component.module.lass</dt><dd class="module-imported"></dd>
      <dt>preamble-test.lass</dt><dd class="preamble-imported"></dd>
      <dt>universal-mustache.lass</dt><dd class="universal-imported"></dd>
    </dl>
  </article>

  <article class="module-graph-demo">
    <div class="module-graph-demo-title">Module Graph Integration (Story 2.6)</div>
    <p class="module-graph-demo-status">Using design tokens from JSON in Lass preamble</p>
    <p><small>The gradient colors come from <code>tokens.json</code> imported in the preamble.</small></p>
  </article>

  <article class="preamble-test">
    <div class="preamble-test-title">Preamble Execution (Story 2.2)</div>
    <p>Styles from <code>preamble-test.lass</code> with preamble side effects.</p>
  </article>

  <article class="universal-mustache-test">
    <div class="${styles.title}">Universal {{ }} (Story 2.5)</div>
    <p>Expressions inside strings, url(), and comments.</p>
  </article>

  <article class="${styles.container}">
    <div class="${styles.title}">CSS Modules</div>
    <p>Scoped classes from <code>component.module.lass</code></p>
    <ul>${Object.values(styles).join(', ')}</ul>
  </article>
`;
