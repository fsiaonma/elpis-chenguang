// Public hosts have no trusted Sites identity provider. Keep backup-code access,
// but never let client-supplied identity headers select another user's library.
import app from './dist/server/index.js'

export default {
  fetch(request, env) {
    const headers = new Headers(request.headers)
    headers.delete('oai-authenticated-user-id')
    headers.delete('oai-authenticated-user-email')
    return app.fetch(new Request(request, { headers }), env)
  },
}
