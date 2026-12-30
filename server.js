const fs = require('node:fs')
if (fs.existsSync('.env')) process.loadEnvFile('.env')
process.env._ENV = 'production'
process.env.PORT ||= '8041'
process.env.IP = '127.0.0.1'
process.umask(0o077)
require('@fsiaonma/elpis').serverStart({ name: '呈光 AI · 经营助手', homePage: '/view/sea', aiRuntime: true })
