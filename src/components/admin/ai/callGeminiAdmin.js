// src/components/admin/ai/callGeminiAdmin.js
// Makes the secure Cloud Function call for the Admin AI Assistant

import { httpsCallable } from 'firebase/functions'
import { functions } from '../../../firebase/config'

/**
 * Calls the secure callGeminiAdmin Cloud Function which dynamically compiles the live
 * hotel context on the server, rate-limits queries, and queries Gemini.
 *
 * @param {string} userMessage         - The admin's latest message
 * @param {string} _context            - (unused, kept for contract compatibility)
 * @param {Array}  conversationHistory - Previous { sender, text } messages
 * @returns {Promise<string>}          - Gemini's reply text
 * @throws Error('NETWORK_ERROR')      - Invocation failure
 */
export const callGeminiAdmin = async (userMessage, _context, conversationHistory = []) => {
  try {
    const adminAiFn = httpsCallable(functions, 'callGeminiAdmin')
    const result = await adminAiFn({
      userMessage,
      messages: conversationHistory.map(m => ({
        sender: m.sender,
        text: m.text
      }))
    })
    return result.data
  } catch (err) {
    console.error('Admin AI Assistant Error:', err)
    throw new Error('NETWORK_ERROR')
  }
}
