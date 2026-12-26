import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {it,expect} from 'vitest';
import ShinyText from './src/react';

it('renders a single inline phrase for string children even before hydration',()=>{
  const html=renderToStaticMarkup(createElement(ShinyText,{className:'copy'},'Terms & rates'));
  expect(html.match(/Terms &amp; rates/g)).toHaveLength(1);
  expect(html).toContain('data-variant="inline"');
  expect(html).toContain('class="copy"');
  expect(html).not.toContain('<svg');
});
it('uses the status example with a decorative mark by default',()=>{
  const html=renderToStaticMarkup(createElement(ShinyText));
  expect(html).toContain('Rendering preview');
  expect(html).toContain('aria-hidden="true"');
});
