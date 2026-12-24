import { css } from "lit";
export const style = css`
  :host {
    display: block;
    color: #122f3c;
    background: #f2f6f6;
    font: 15px/1.5 system-ui;
    min-height: 100vh;
    --green: #006b60;
    --line: #d6e1e3;
  }
  * {
    box-sizing: border-box;
  }
  main {
    max-width: 1350px;
    padding: 30px 4% 80px;
    margin: auto;
  }
  header,
  .row,
  nav {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }
  header {
    background: #102e3a;
    color: white;
    padding: 16px 4%;
    font-weight: 650;
  }
  .logo {
    background: #9bf2d3;
    color: #103744;
    border-radius: 10px;
    padding: 5px 10px;
    font-size: 21px;
  }
  .push {
    margin-left: auto;
  }
  small,
  .sub {
    font-size: 13px;
    color: #526b75;
  }
  header small {
    color: #b7ddd9;
  }
  h1,
  h2,
  h3,
  p {
    margin: 0 0 9px;
  }
  h1 {
    font-size: clamp(27px, 3vw, 40px);
    letter-spacing: -1px;
  }
  h2 {
    font-size: 21px;
  }
  h3 {
    font-size: 16px;
  }
  button,
  select,
  input,
  .file {
    font: inherit;
    border: 1px solid #c1ced2;
    background: white;
    color: inherit;
    border-radius: 9px;
    padding: 10px 13px;
    max-width: 100%;
  }
  button,
  .file,
  select {
    cursor: pointer;
    font-weight: 550;
  }
  button:hover,
  .file:hover {
    background: #e4f6f0;
    color: #104d43;
  }
  button:disabled {
    opacity: 0.6;
    cursor: wait;
  }
  .primary {
    background: var(--green);
    color: white;
    border-color: var(--green);
  }
  :focus-visible,
  .file:focus-within {
    outline: 3px solid #3786ed;
    outline-offset: 2px;
  }
  .file input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
  }
  section,
  article {
    background: white;
    border: 1px solid var(--line);
    border-radius: 15px;
    padding: 22px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  section {
    margin: 18px 0;
  }
  .metrics {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 14px;
    margin: 18px 0;
  }
  strong {
    display: block;
    font-size: 32px;
    line-height: 1.3;
    letter-spacing: -1px;
    margin-top: 6px;
  }
  nav {
    border-bottom: 1px solid var(--line);
    margin: 20px 0;
    gap: 6px;
  }
  nav button {
    background: none;
    border: none;
    border-radius: 0;
    border-bottom: 3px solid transparent;
  }
  nav button[aria-pressed="true"] {
    border-color: var(--green);
    color: var(--green);
  }
  .grid {
    display: grid;
    grid-template-columns: 1fr 1.2fr;
    gap: 16px;
    align-items: start;
  }
  .track {
    display: flex;
    height: 17px;
    overflow: hidden;
    border-radius: 6px;
    margin: 20px 0;
    background: #edf3f3;
  }
  .dot {
    display: inline-block;
    width: 11px;
    height: 11px;
    border-radius: 3px;
    margin-right: 10px;
  }
  .line {
    padding: 13px 0;
    border-bottom: 1px solid #e2eaec;
  }
  .list {
    max-height: 520px;
    overflow: auto;
    margin-top: 10px;
  }
  .item {
    display: block;
    text-align: left;
    width: 100%;
    border: 0;
    padding: 13px;
    border-radius: 6px;
    overflow-wrap: anywhere;
  }
  .item[aria-pressed="true"],
  .tint {
    background: #e3f6ef;
    color: #075749;
  }
  .tag {
    display: inline-block;
    background: #edf3f6;
    border-radius: 6px;
    padding: 5px 9px;
    margin: 3px;
    font-size: 13px;
  }
  .link {
    color: var(--green);
    border: none;
    background: none;
    padding: 3px;
    text-align: left;
    text-decoration: underline;
  }
  label {
    display: grid;
    gap: 5px;
    font-size: 14px;
    font-weight: 550;
  }
  .rates {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin: 18px 0;
  }
  .rates input {
    min-width: 0;
    width: 100%;
  }
  summary {
    cursor: pointer;
    font-weight: 650;
  }
  details {
    padding: 14px 0;
    border-bottom: 1px solid var(--line);
  }
  .warn {
    background: #fff2d8;
    padding: 12px;
    border-radius: 8px;
    color: #704800;
    margin: 12px 0;
  }
  .health h2 { margin: 0; }
  .health-grid {
    display:grid; grid-template-columns: 1fr 1.3fr 1fr 1fr;
    margin: 18px 0 4px; background: #eff7f6; border-radius: 12px;
  }
  .health-grid > div { padding: 16px; font-weight: 600; }
  .health-grid strong { display:block; font-size:28px; color:var(--green); line-height:44px; }
  .health-grid .stamp {font-size:18px;}
  .health small {display:block; font-weight:400;}
  .health progress {width:100%; height:6px; accent-color:var(--green); display:block; margin-bottom:6px;}
  .health details {padding-bottom:0; border:0;}
  .health .danger, .health .danger small {color:#9d4212;}
  .health .tools {margin:15px 0;}
  .health-list {max-height:320px; overflow:auto;}
  .health-item {
    display:grid; grid-template-columns: 1.3fr 1fr 1fr; align-items:center;
    padding:12px 4px; gap:10px; border-top:1px solid var(--line);
  }
  @media(max-width:900px) { .health-grid {grid-template-columns:1fr 1fr;} }
  @media(max-width:540px) {
    .health-item {grid-template-columns:1fr;}
    .health-grid > div {padding:10px;}
    .health-grid .stamp {line-height:1.3; font-size:16px; margin:6px 0;}
  }
  @media (max-width: 800px) {
    .grid {
      grid-template-columns: 1fr;
    }
    .metrics {
      grid-template-columns: 1fr 1fr;
    }
    article,
    section {
      padding: 15px;
    }
    nav button {
      font-size: 13px;
      padding: 9px;
    }
    .push {
      margin-left: 0;
    }
    header small {
      display: none;
    }
    .list {
      max-height: 280px;
    }
  }
`;
