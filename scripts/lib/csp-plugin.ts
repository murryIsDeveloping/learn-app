/**
 * Adds a Content-Security-Policy to the built page. It is a meta tag, because GitHub Pages cannot send
 * headers. The dev server gets none, since hot reloading needs inline scripts.
 *
 * Everything must come from our own files. Inline scripts are allowed by the hash of their content.
 * Inline styles need nothing: React sets them through the DOM, which the policy does not restrict.
 * Not possible in a meta tag: frame-ancestors, report-uri and sandbox.
 */
import { createHash } from 'node:crypto'
import type { Plugin } from 'vite'

/** The CSP source for each inline script in the page. */
export function inlineScriptHashes(html: string): string[] {
  return [...html.matchAll(/<script(?![^>]*\ssrc\s*=)[^>]*>([\s\S]*?)<\/script\s*>/gi)].map((match) => {
    // Browsers turn Windows line endings into \n before they hash.
    const code = (match[1] ?? '').replace(/\r\n?/g, '\n')
    return `'sha256-${createHash('sha256').update(code, 'utf8').digest('base64')}'`
  })
}

export function buildPolicy(html: string): string {
  return [
    "default-src 'none'",
    ["script-src 'self'", ...inlineScriptHashes(html)].join(' '),
    "style-src 'self'",
    "img-src 'self'",
    "font-src 'self'",
    // Recordings of the app, and what the learner just recorded, which is a blob in memory.
    "media-src 'self' blob:",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')
}

export function cspPlugin(): Plugin {
  return {
    name: 'learn-app:csp',
    apply: 'build',
    transformIndexHtml: {
      // Last, so that it sees every script other plugins add.
      order: 'post',
      handler: (html) => [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: buildPolicy(html) },
          // Before anything it should apply to.
          injectTo: 'head-prepend',
        },
      ],
    },
  }
}
