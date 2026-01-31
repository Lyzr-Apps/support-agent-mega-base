import { useState, useEffect, useRef } from 'react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Send, Bot, User, Sparkles, MessageCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

// =============================================================================
// TypeScript Interfaces - Based on actual test response
// =============================================================================

interface SupportResult {
  answer: string
  sources: string[]
  confidence: number
  follow_up_suggestions: string[]
}

interface SupportResponse {
  status: 'success' | 'error'
  result: SupportResult
  metadata?: {
    agent_name?: string
    timestamp?: string
  }
}

interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: Date
  followUpSuggestions?: string[]
  confidence?: number
}

// =============================================================================
// Configuration
// =============================================================================

const AGENT_ID = "697e952bd36f070193f5de7f"

// Suggested questions for welcome card
const SUGGESTED_QUESTIONS = [
  "How can I reset my password?",
  "What are your pricing plans?",
  "How do I get started?",
  "How can I contact support?"
]

// =============================================================================
// Helper Components (defined outside to avoid re-creation)
// =============================================================================

function TypingIndicator() {
  return (
    <div className="flex items-center space-x-2 px-4 py-3 bg-blue-50 rounded-lg max-w-[80%]">
      <Bot className="w-5 h-5 text-blue-600 flex-shrink-0" />
      <div className="flex space-x-1">
        <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
        <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
        <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
      </div>
      <span className="text-sm text-gray-600">Agent is typing...</span>
    </div>
  )
}

function WelcomeCard({ onSuggestionClick }: { onSuggestionClick: (q: string) => void }) {
  return (
    <Card className="max-w-2xl mx-auto mb-6 border-blue-200 bg-gradient-to-br from-blue-50 to-white">
      <CardHeader>
        <div className="flex items-center space-x-2 mb-2">
          <div className="p-2 bg-blue-600 rounded-lg">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <CardTitle className="text-2xl text-gray-900">Welcome to Support AI</CardTitle>
        </div>
        <CardDescription className="text-gray-700">
          I'm your AI assistant, here to help you with any questions. Select a topic below or type your own question.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {SUGGESTED_QUESTIONS.map((question, i) => (
            <Button
              key={i}
              variant="outline"
              className="justify-start text-left h-auto py-3 px-4 border-blue-200 hover:bg-blue-50 hover:border-blue-300"
              onClick={() => onSuggestionClick(question)}
            >
              <MessageCircle className="w-4 h-4 mr-2 flex-shrink-0 text-blue-600" />
              <span className="text-sm text-gray-700">{question}</span>
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function ChatBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user'

  return (
    <div className={cn('flex mb-4', isUser ? 'justify-end' : 'justify-start')}>
      <div className={cn('flex items-start space-x-2 max-w-[80%]', isUser && 'flex-row-reverse space-x-reverse')}>
        {/* Avatar */}
        <div className={cn(
          'flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center',
          isUser ? 'bg-gray-300' : 'bg-blue-600'
        )}>
          {isUser ? (
            <User className="w-4 h-4 text-gray-700" />
          ) : (
            <Bot className="w-4 h-4 text-white" />
          )}
        </div>

        {/* Message content */}
        <div className="flex flex-col space-y-1">
          <div className={cn(
            'px-4 py-3 rounded-lg',
            isUser
              ? 'bg-gray-200 text-gray-900'
              : 'bg-blue-600 text-white'
          )}>
            <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>
          </div>

          {/* Confidence badge for agent messages */}
          {!isUser && message.confidence !== undefined && (
            <div className="flex items-center space-x-2 px-2">
              <Badge variant="outline" className="text-xs border-blue-300 text-blue-700 bg-blue-50">
                Confidence: {Math.round(message.confidence * 100)}%
              </Badge>
            </div>
          )}

          {/* Timestamp */}
          <span className={cn(
            'text-xs px-2',
            isUser ? 'text-right text-gray-500' : 'text-left text-gray-500'
          )}>
            {message.timestamp.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
          </span>

          {/* Follow-up suggestions */}
          {!isUser && message.followUpSuggestions && message.followUpSuggestions.length > 0 && (
            <div className="flex flex-col space-y-1 mt-2">
              <span className="text-xs text-gray-600 px-2">Suggested questions:</span>
              {message.followUpSuggestions.map((suggestion, i) => (
                <Button
                  key={i}
                  variant="ghost"
                  size="sm"
                  className="justify-start text-left h-auto py-2 px-3 text-xs hover:bg-blue-50 text-blue-700"
                  onClick={() => {
                    // This will be handled by parent component
                    const event = new CustomEvent('suggestion-click', { detail: suggestion })
                    window.dispatchEvent(event)
                  }}
                >
                  <MessageCircle className="w-3 h-3 mr-1 flex-shrink-0" />
                  {suggestion}
                </Button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// =============================================================================
// Main Component
// =============================================================================

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sessionId] = useState(`session-${Date.now()}`)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  // Handle suggestion clicks from chat bubbles
  useEffect(() => {
    const handleSuggestionClick = (e: Event) => {
      const customEvent = e as CustomEvent
      if (customEvent.detail) {
        handleSendMessage(customEvent.detail)
      }
    }
    window.addEventListener('suggestion-click', handleSuggestionClick)
    return () => window.removeEventListener('suggestion-click', handleSuggestionClick)
  }, [])

  const handleSendMessage = async (messageText?: string) => {
    const text = messageText || input.trim()
    if (!text || isLoading) return

    setError(null)

    // Clear input immediately
    setInput('')

    // Add user message
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date()
    }
    setMessages(prev => [...prev, userMessage])

    // Set loading state
    setIsLoading(true)

    try {
      // Call the AI agent
      const result = await callAIAgent(text, AGENT_ID, { session_id: sessionId })

      if (result.success && result.response.status === 'success') {
        const supportResult = result.response.result as SupportResult

        // Add agent response
        const agentMessage: ChatMessage = {
          id: `agent-${Date.now()}`,
          role: 'agent',
          content: supportResult.answer || 'I received your message but could not generate a response.',
          timestamp: new Date(),
          followUpSuggestions: supportResult.follow_up_suggestions || [],
          confidence: supportResult.confidence
        }
        setMessages(prev => [...prev, agentMessage])
      } else {
        // Handle error response
        setError(result.error || 'Failed to get response from support agent')

        const errorMessage: ChatMessage = {
          id: `agent-${Date.now()}`,
          role: 'agent',
          content: `I apologize, but I'm having trouble processing your request right now. Please try again or contact our support team directly.`,
          timestamp: new Date()
        }
        setMessages(prev => [...prev, errorMessage])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error')

      const errorMessage: ChatMessage = {
        id: `agent-${Date.now()}`,
        role: 'agent',
        content: 'I encountered an error. Please check your connection and try again.',
        timestamp: new Date()
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  const handleSuggestionClick = (question: string) => {
    handleSendMessage(question)
  }

  return (
    <div className="flex flex-col h-screen bg-gradient-to-br from-gray-50 to-blue-50">
      {/* Header (10%) */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 shadow-sm">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-600 rounded-lg">
              <Bot className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Customer Support AI</h1>
              <p className="text-sm text-gray-600">Intelligent assistance powered by AI</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            <span className="text-sm text-gray-600">Online</span>
          </div>
        </div>
      </header>

      {/* Chat Area (80%) */}
      <div className="flex-1 overflow-hidden">
        <ScrollArea className="h-full" ref={scrollAreaRef}>
          <div className="max-w-4xl mx-auto px-6 py-6">
            {/* Welcome card - shown only when no messages */}
            {messages.length === 0 && (
              <WelcomeCard onSuggestionClick={handleSuggestionClick} />
            )}

            {/* Chat messages */}
            <div className="space-y-4">
              {messages.map((message) => (
                <ChatBubble key={message.id} message={message} />
              ))}
            </div>

            {/* Typing indicator */}
            {isLoading && (
              <div className="mt-4">
                <TypingIndicator />
              </div>
            )}

            {/* Error display */}
            {error && (
              <Card className="mt-4 border-red-200 bg-red-50">
                <CardContent className="pt-4">
                  <p className="text-sm text-red-700">{error}</p>
                </CardContent>
              </Card>
            )}

            {/* Scroll anchor */}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>
      </div>

      {/* Input Section (10%) */}
      <div className="bg-white border-t border-gray-200 px-6 py-4 shadow-lg">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center space-x-3">
            <div className="flex-1 relative">
              <Input
                type="text"
                placeholder="Type your question here... (Press Enter to send)"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={handleKeyPress}
                disabled={isLoading}
                maxLength={500}
                className="pr-16 py-6 text-base border-gray-300 focus:border-blue-500 focus:ring-blue-500"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">
                {input.length}/500
              </span>
            </div>
            <Button
              onClick={() => handleSendMessage()}
              disabled={!input.trim() || isLoading}
              size="lg"
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-6"
            >
              <Send className="w-5 h-5" />
            </Button>
          </div>
          <p className="text-xs text-gray-500 mt-2 text-center">
            AI-powered support assistant - Responses are generated in real-time
          </p>
        </div>
      </div>
    </div>
  )
}
