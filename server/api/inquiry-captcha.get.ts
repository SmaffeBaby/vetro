import { inquiryCaptcha } from '../lib/inquiry-captcha'

export default defineEventHandler(event => inquiryCaptcha.challengeHandler(event))
