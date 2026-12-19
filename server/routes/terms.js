import express from 'express'
import { loadSettings, saveSettings } from '../config.js'

const router = express.Router()

/** 术语表：[{ correct: '张伟', aliases: ['章伟'] }] */
router.get('/', (req, res) => {
  res.json({ terms: loadSettings().terms || [] })
})

router.put('/', (req, res) => {
  const terms = Array.isArray(req.body?.terms) ? req.body.terms : []
  const cleaned = terms
    .filter((t) => t && typeof t.correct === 'string' && t.correct.trim())
    .map((t) => ({
      correct: t.correct.trim(),
      aliases: Array.isArray(t.aliases) ? t.aliases.filter(Boolean) : []
    }))
  const next = saveSettings({ terms: cleaned })
  res.json({ terms: next.terms })
})

export default router
