import { readFileSync } from 'node:fs';
import { parse } from 'react-native-svg';
import { inlineStyles } from 'react-native-svg/css';

const { compatibilityTargets, patchSource } = require('./patch-build-tools.js');

describe('build tooling compatibility', () => {
  test('accepts only reviewed inputs and is safe to repeat after installation', () => {
    const targets = compatibilityTargets();
    expect(targets).toHaveLength(3);
    for (const target of targets) {
      const installed = readFileSync(target.filename, 'utf8');
      const original = installed.replace(target.after, target.before);
      expect(original).not.toBe(installed);
      expect(patchSource(target, original)).toBe(installed);
      expect(patchSource(target, installed)).toBe(installed);
      expect(() => patchSource(target, original + '\n')).toThrow('Unexpected build tool source');
      expect(() => patchSource({ ...target, after: '' }, original)).toThrow('Unexpected compatibility patch output');
    }
  });

  test('the SVG parser still applies nested selectors to the intended device artwork', () => {
    const artwork = parse(
      '<svg><style>g > .active { fill: #9966ff }</style><g><circle class="active"/><circle/></g></svg>',
      inlineStyles,
    );
    const group = artwork?.children.at(-1);
    expect(group).toHaveProperty('props.children.0.props.style.fill', '#9966ff');
    expect(group).not.toHaveProperty('props.children.1.props.style.fill');
  });
});
