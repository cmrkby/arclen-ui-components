import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {it,expect} from 'vitest';
import StaggeredText from './src/react';

it('renders server headings as live text with optional clock and inherited layout',()=>{
  const html=renderToStaticMarkup(createElement(StaggeredText,{as:'h1',className:'hero'},'Tea & toast'));
  expect(html).toContain('<h1 class="hero"');
  expect(html).toContain('data-layout="flow"');
  expect(html).toContain('Tea &amp; toast');
  expect(html).not.toContain('<svg');
  expect(renderToStaticMarkup(createElement(StaggeredText))).toContain('stg-minute');
});
