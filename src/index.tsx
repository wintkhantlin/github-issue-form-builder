/* @refresh reload */
import { render } from 'solid-js/web'
import '@fontsource-variable/noto-sans';

import './index.css'
import App from './App'

const root = document.getElementById('root')
if (root) {
  // Replace pre-hydration SEO shell before mounting the SolidJS workspace
  root.innerHTML = ''
  render(() => <App />, root)
}
