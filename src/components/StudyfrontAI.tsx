import { useState, useRef } from 'react';
import { Plus, Mic, Send, Sparkles, X, Image, FileText } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface StudyfrontAIProps {
  onBack?: () => void;
}

export function StudyfrontAI({ onBack }: StudyfrontAIProps) {
  const [message, setMessage] = useState('');
  const [attachments, setAttachments] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // The assistant isn't connected to an AI service yet. Until it is, keep the
  // user's message where it is and say so, rather than silently clearing it.
  const handleSend = () => {
    if (!message.trim() && attachments.length === 0) return;
    toast.info("StudyFront AI isn't available yet — it's coming soon.");
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setAttachments((prev) => [...prev, ...files]);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const toggleRecording = () => {
    toast.info("Voice input isn't available yet — it's coming soon.");
  };

  return (
    <div className="flex-1 flex flex-col bg-background">
      {/* Main Content - Centered */}
      <div className="flex-1 flex flex-col items-center justify-center p-8">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center mb-5">
          <Sparkles className="w-8 h-8 text-primary" />
        </div>
        <h1 className="text-xl font-semibold text-foreground mb-1.5 flex items-center gap-2">
          StudyFront AI
          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
            Coming soon
          </span>
        </h1>
        <p className="text-sm text-muted-foreground text-center max-w-sm mb-8">
          Your intelligent study assistant is on its way. Soon you'll be able to
          ask questions, get explanations, and enhance your learning experience.
        </p>

        {/* Prompt Bar — pill-shaped, centered, constrained width */}
        <div className="w-full max-w-lg">
          {/* Attachments Preview */}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3 justify-center">
              {attachments.map((file, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2 px-3 py-1.5 bg-accent rounded-lg text-sm"
                >
                  {file.type.startsWith('image/') ? (
                    <Image className="w-4 h-4 text-muted-foreground" />
                  ) : (
                    <FileText className="w-4 h-4 text-muted-foreground" />
                  )}
                  <span className="truncate max-w-[150px]">{file.name}</span>
                  <button
                    onClick={() => removeAttachment(index)}
                    className="p-0.5 hover:bg-muted rounded"
                  >
                    <X className="w-3 h-3 text-muted-foreground" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 bg-accent/50 rounded-full px-3 py-2 border border-border/50 shadow-sm">
            {/* Attach Button */}
            <Popover>
              <PopoverTrigger asChild>
                <button className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-accent transition-colors flex-shrink-0">
                  <Plus className="w-4 h-4 text-muted-foreground" />
                </button>
              </PopoverTrigger>
              <PopoverContent
                className="w-48 p-1 bg-popover border border-border shadow-lg"
                align="start"
                side="top"
              >
                <button
                  onClick={() => {
                    if (fileInputRef.current) {
                      fileInputRef.current.accept = 'image/*';
                      fileInputRef.current.click();
                    }
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent transition-colors"
                >
                  <Image className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">Upload image</span>
                </button>
                <button
                  onClick={() => {
                    if (fileInputRef.current) {
                      fileInputRef.current.accept = '.pdf,.doc,.docx,.txt';
                      fileInputRef.current.click();
                    }
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-md hover:bg-accent transition-colors"
                >
                  <FileText className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">Upload document</span>
                </button>
              </PopoverContent>
            </Popover>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              className="hidden"
              multiple
            />

            {/* Text Input */}
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Ask StudyFront AI anything..."
              className="flex-1 bg-transparent border-none outline-none text-foreground placeholder:text-muted-foreground text-sm min-w-0"
            />

            {/* Microphone Button */}
            <button
              onClick={toggleRecording}
              className="w-8 h-8 flex items-center justify-center rounded-full transition-colors flex-shrink-0 hover:bg-accent text-muted-foreground"
            >
              <Mic className="w-4 h-4" />
            </button>

            {/* Send Button */}
            <button
              onClick={handleSend}
              disabled={!message.trim() && attachments.length === 0}
              className={cn(
                'w-8 h-8 flex items-center justify-center rounded-full transition-colors flex-shrink-0',
                message.trim() || attachments.length > 0
                  ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                  : 'bg-muted text-muted-foreground cursor-not-allowed'
              )}
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
