import express from 'express'
import { loadSettings, saveSettings } from '../config.js'

const router = express.Router()

router.get('/', (req, res) => {
  res.json(loadSettings())
})

const ALLOWED = ['outputDir', 'compressOutputDir', 'quality', 'normalizeNumbers', 'terms', 'vad']

router.put('/', (req, res) => {
  const patch = {}
  for (const key of ALLOWED) {
    if (req.body && key in req.body) patch[key] = req.body[key]
  }
  const next = saveSettings(patch)
  res.json(next)
})

export default router
