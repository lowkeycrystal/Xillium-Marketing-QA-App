import { Upload, FileText, X, CheckCircle, AlertTriangle, Info, Loader2, Globe, Image as ImageIcon, Trash2, History, ChevronRight, ChevronDown, MessageSquare, Send, GitCompare } from 'lucide-react';
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { getGeminiClient, AnalysisResponse, QAResult } from '@/services/gemini';
import { cn } from '@/lib/utils';
import axios from 'axios';

interface HistoryItem extends QAResult {
  id: string;
  isChecked: boolean;
  timestamp: number;
}

interface PageHistory {
  id: string; // URL or filename
  type: 'url' | 'file' | 'design' | 'video';
  lastUpdated: number;
  items: HistoryItem[];
  summary?: string;
}

export default function QAInterface() {
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'url' | 'file' | 'design' | 'video'>('url');
  const [brandContext, setBrandContext] = useState<'none' | 'enterprise' | 'clinic'>('none');
  
  // Design QA State
  const [designFile, setDesignFile] = useState<File | null>(null);
  const [designPreview, setDesignPreview] = useState<string | null>(null);
  const [platformContext, setPlatformContext] = useState<string>('Social Media (LinkedIn, Facebook, GMB, Youtube Community)');

  // Video QA State
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [videoInputMode, setVideoInputMode] = useState<'url' | 'file'>('url');
  const [isVideoUploading, setIsVideoUploading] = useState(false);
  const [videoFileData, setVideoFileData] = useState<string | null>(null);
  const [videoPlatforms, setVideoPlatforms] = useState({
    youtube: true,
    gmb: false,
    linkedin: false,
    facebook: false
  });

  // Current Analysis State
  const [currentAnalysis, setCurrentAnalysis] = useState<PageHistory | null>(null);
  const [currentContext, setCurrentContext] = useState<{
    text?: string, 
    base64Data?: string, 
    mimeType?: string
  } | null>(null);
  
  // Chat State
  const [chatMessages, setChatMessages] = useState<{role: 'user' | 'assistant', text: string}[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatting, setIsChatting] = useState(false);
  const [quote, setQuote] = useState('');
  const [isWhatsNewOpen, setIsWhatsNewOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom of chat only when there are messages, keeping it contained
  useEffect(() => {
    if (chatMessages.length > 0) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [chatMessages]);

  // Ensure page always starts at the top
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const quotes = [
      "Quality is not an act, it is a habit.",
      "The best way to predict the future is to create it.",
      "Design is not just what it looks like and feels like. Design is how it works.",
      "Trivia: The first website ever created is still online!",
      "Simplicity is the ultimate sophistication.",
      "Trivia: The phrase 'bug' was coined when a real moth caused a computer malfunction.",
      "Every great design begins with an even better story.",
      "Good design is obvious. Great design is transparent.",
      "Trivia: The QWERTY keyboard was designed to slow typists down to prevent jamming.",
      "Words matter. Choose them wisely.",
      "Make it simple, but significant.",
      "Trivia: Over 90% of online experiences begin with a search engine.",
      "Details are not the details. They make the design.",
      "Trivia: The first computer mouse was made of wood.",
      "Design adds value faster than it adds costs.",
      "Content precedes design. Design in the absence of content is not design, it's decoration.",
      "Trivia: Google's original name was Backrub.",
      "Perfection is achieved not when there is nothing more to add, but when there is nothing left to take away.",
      "Keep going. You're doing great!",
      "Trivia: Email existed before the World Wide Web."
    ];
    
    // Ensure we don't pick the same quote twice in a row
    const lastQuote = sessionStorage.getItem('lastQAQuote');
    let availableQuotes = quotes.filter(q => q !== lastQuote);
    
    // Fallback if something goes wrong
    if (availableQuotes.length === 0) availableQuotes = quotes;
    
    const selectedQuote = availableQuotes[Math.floor(Math.random() * availableQuotes.length)];
    sessionStorage.setItem('lastQAQuote', selectedQuote);
    setQuote(selectedQuote);
  }, []);

  const generateId = (item: QAResult) => {
    // Simple hash for ID based on content to detect duplicates
    // Using full base64 string to avoid collisions
    return btoa(unescape(encodeURIComponent(`${item.category}-${item.issue}-${item.suggestion}`)));
  };

  const toggleItem = (itemId: string) => {
    setCurrentAnalysis(prev => {
      if (!prev) return prev;

      const updatedItems = prev.items.map(item => 
        item.id === itemId ? { ...item, isChecked: !item.isChecked } : item
      );

      return {
        ...prev,
        items: updatedItems
      };
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      
      // Create preview for images
      if (selectedFile.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setPreview(reader.result as string);
        };
        reader.readAsDataURL(selectedFile);
      } else {
        setPreview(null);
      }
      setError(null);
    }
  };

  const handleDesignFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setDesignFile(selectedFile);
      if (selectedFile.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onloadend = () => setDesignPreview(reader.result as string);
        reader.readAsDataURL(selectedFile);
      } else {
        setDesignPreview(null);
      }
      setError(null);
    }
  };

  const handleVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      
      // Limit to 20MB to prevent browser Out of Memory crashes and align with inline data API limits
      if (selectedFile.size > 20 * 1024 * 1024) {
        setError("Video chunk size exceeds 20MB limit for local processing. Please use a smaller video or provide a URL instead.");
        setVideoFile(null);
        setVideoPreview(null);
        setVideoFileData(null);
        return;
      }
      
      setVideoFile(selectedFile);
      setVideoPreview(URL.createObjectURL(selectedFile));
      setError(null);
      setIsVideoUploading(true);
      try {
        const base64 = await readFileAsBase64(selectedFile);
        setVideoFileData(base64);
      } catch (err) {
        console.error("Error reading video file:", err);
        setError("Failed to process video file locally.");
      } finally {
        setIsVideoUploading(false);
      }
    }
  };

  const readFileAsBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result.split(',')[1]);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const selectedFile = e.dataTransfer.files[0];
      setFile(selectedFile);
      if (selectedFile.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setPreview(reader.result as string);
        };
        reader.readAsDataURL(selectedFile);
      } else {
        setPreview(null);
      }
      setActiveTab('file');
      setError(null);
    }
  };

  const analyzeContent = async () => {
    setIsAnalyzing(true);
    setError(null);

    try {
      const ai = getGeminiClient();
      let prompt = "";
      let parts: any[] = [];
      
      let brandGuidelines = "";
      if (brandContext === 'enterprise') {
        brandGuidelines = `
      STRICT BRAND GUIDELINES (Xillium Enterprise Solutions):
      - Brand Name: Xillium Enterprise Solutions
      - Target Audience: Hospitals, MSOs, healthcare networks, enterprise healthcare organizations.
      - Tone/Purpose: Enterprise-grade operational infrastructure, trusted, scalable, efficient.
      - Colors: STRICTLY use deep navy and premium purple tones (#000051, #000080, #4000C0, #6000E0, #7F00FF). Flag any other primary colors.
      - Typography: Primary (Titles/Headings): Nunito Sans. Secondary (Body): Inter.
      - Logo Rules: STRICTLY use "Xillium Enterprise Solutions" logo (purple on light backgrounds, white on dark). Do NOT use "Clinic Solutions" or general "Xillium" logo. Do not modify, distort, or recolor.
      - Uniforms: If people are shown in uniform, they MUST wear dark purple scrubs with lighter purple trim on the V-neck. EXCEPTION: Admins or staff in standard business attire are allowed. Flag any other uniform colors (like blue).
      - CROSS-BRANDING CHECK: If you detect Xillium Clinic Solutions branding (e.g., Clinic logo, Poppins font, light blue/navy blue colors, or Clinic uniforms), explicitly state in your findings that they are incorrectly using Clinic Solutions branding instead of Enterprise Solutions branding.
      `;
      } else if (brandContext === 'clinic') {
        brandGuidelines = `
      STRICT BRAND GUIDELINES (Xillium Clinic Solutions):
      - Brand Name: Xillium Clinic Solutions
      - Target Audience: Clinics, private practices, small to mid-sized healthcare providers.
      - Tone/Purpose: Trusted clinical support partner, enhances workflow efficiency, operational stability.
      - Colors: STRICTLY use professional blue tones (#2CA3DB, #1043A8, #051E4E). Flag any other primary colors (like purple).
      - Typography: Primary (Titles/Headings): Poppins. Secondary (Body): Inter.
      - Logo Rules: STRICTLY use "Xillium Clinic Solutions" logo (blue on light backgrounds, white on dark). Do NOT use "Enterprise Solutions" or general "Xillium" logo. Do not modify, distort, or recolor.
      - Uniforms: If people are shown in uniform, they MUST wear dark navy blue pants, and a top with a dark navy blue body, light blue sleeves, and light blue V-neck trim. EXCEPTION: Admins or staff in standard business attire are allowed. Flag any other uniform colors (like purple).
      - CROSS-BRANDING CHECK: If you detect Xillium Enterprise Solutions branding (e.g., Enterprise logo, Nunito Sans font, purple colors, or Enterprise purple scrubs), explicitly state in your findings that they are incorrectly using Enterprise Solutions branding instead of Clinic Solutions branding.
      `;
      }

      if (activeTab === 'url' && url) {
        // Fetch URL content via backend
        try {
          const response = await axios.post('/api/fetch-url', { url });
          const { title, content } = response.data;
          
          prompt = `Analyze the following webpage content for spelling, grammar, and general content quality. 
          ${brandGuidelines}
          
          Webpage Title: ${title}
          
          Content:
          ${content}
          
          Instructions:
          1. Identify spelling and grammar errors.
          2. Check for content clarity and quality.
          3. REPETITION & REDUNDANCY RULES: 
             - The content is extracted from HTML and may contain duplicate sections due to responsive design (e.g., mobile vs desktop menus). 
             - IGNORE duplicates if the same text appears multiple times. This is likely code redundancy, not a content error.
             - Only flag repetition if it appears to be an accidental copy-paste within the SAME paragraph or section.
             - NOTE: Review idea/concept/content redundancy that might exist on separate lines/sections. Even if the text is not an exact copy, flag it if the same idea is repeated excessively.
          4. CONTEXT AWARENESS: The content provided preserves newlines. Treat separate lines as separate contexts (e.g., a Header followed by a Body). Do not try to merge a header with the following sentence to check for fragments.
          5. VISUAL & DESIGN CHECK: Evaluate potential design issues such as alignments, color consistency, and visual hierarchy based on the content structure and brand guidelines. However, do not be too strict about this since you are analyzing extracted text. Only flag obvious structural or thematic design inconsistencies.
          6. DUPLICATE CHARACTERS & WORDS: Explicitly check for and flag unwanted duplicate periods (e.g., ".."), symbols (e.g., ",,"), letters (e.g., "thee" when "the" is meant), and words (e.g., "the the").
          7. LIMIT RESULTS: Limit your findings to the top 50 most critical issues to avoid exceeding response limits.
          8. CURRENT YEAR: The current year is 2026. Do NOT flag "2026" as a future-dated or incorrect copyright year.
          
          Provide a JSON response with the following structure:
          {
            "summary": "A brief summary of the findings.",
            "results": [
              {
                "category": "Spelling" | "Grammar" | "Content" | "Design" | "Alignment" | "Color",
                "issue": "Description of the issue",
                "suggestion": "How to fix it",
                "severity": "Low" | "Medium" | "High"
              }
            ]
          }`;
          
          parts.push({ text: prompt });
          setCurrentContext({ text: content });
          
        } catch (err: any) {
          // Only log if it's not a standard API error (which we handle gracefully)
          if (!err.response || err.response.status >= 500) {
            console.error("Analysis error:", err);
          }
          
          let errorMessage = "Failed to fetch webpage. Please check the URL or try uploading a screenshot instead.";
          
          if (err.response) {
            // Server responded with a status code outside 2xx
            if (err.response.data && typeof err.response.data === 'object' && err.response.data.error) {
              errorMessage = err.response.data.error;
            } else {
              errorMessage = `Server error (${err.response.status}): ${err.response.statusText || 'Unknown error'}`;
            }
          } else if (err.request) {
            // Request was made but no response received
            errorMessage = "No response from server. The backend might be unreachable.";
          } else {
            // Something happened in setting up the request
            errorMessage = err.message || errorMessage;
          }
          
          throw new Error(errorMessage);
        }
      } else if (activeTab === 'file' && file) {
        // Handle File Upload
        const reader = new FileReader();
        const base64Promise = new Promise<string>((resolve, reject) => {
          reader.onload = () => {
            const result = reader.result as string;
            const base64 = result.split(',')[1];
            resolve(base64);
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        const base64Data = await base64Promise;
        
        prompt = `Analyze this image/document for spelling, grammar, alignment, visual hierarchy, and design consistency.
        ${brandGuidelines}
        
        Instructions:
        1. Identify spelling and grammar errors.
        2. Check for alignment, visual hierarchy, and design consistency.
        3. CONCEPT & CONTENT REDUNDANCY: Review idea/concept/content redundancy that might exist on separate lines/sections. Flag it if the same idea is repeated excessively.
        4. DUPLICATE CHARACTERS & WORDS: Explicitly check for and flag unwanted duplicate periods (e.g., ".."), symbols (e.g., ",,"), letters (e.g., "thee" when "the" is meant), and words (e.g., "the the").
        4. LIMIT RESULTS: Limit your findings to the top 50 most critical issues to avoid exceeding response limits.
        5. CURRENT YEAR: The current year is 2026. Do NOT flag "2026" as a future-dated or incorrect copyright year.
        
        Provide a JSON response with the following structure:
          {
            "summary": "A brief summary of the findings.",
            "results": [
              {
                "category": "Spelling" | "Grammar" | "Alignment" | "Visuals" | "Content" | "Other",
                "issue": "Description of the issue",
                "suggestion": "How to fix it",
                "severity": "Low" | "Medium" | "High"
              }
            ]
          }`;

        parts.push({ text: prompt });
        parts.push({
          inlineData: {
            mimeType: file.type,
            data: base64Data
          }
        });
        setCurrentContext({ base64Data, mimeType: file.type });
      } else if (activeTab === 'design' && designFile) {
        const designBase64 = await readFileAsBase64(designFile);

        prompt = `Analyze this design mockup for implementation of core Design Excellence Guidelines.
        Focus strictly on the technical and structural aspects of the design, completely separate from specific brand identity.
        
        PLATFORM CONTEXT: This design is intended for: ${platformContext}.
        Please tailor your analysis to ensure the design is optimized for this specific platform context (e.g., readability at typical viewing sizes, appropriate aspect ratios, platform-specific constraints).
        
        "Let design breathe. Let intention lead. Let craft speak."
        
        DESIGN EXCELLENCE PRINCIPLES TO EVALUATE:
        
        1. Space & Breathing Room:
           - "Let design breathe. Space is the punctuation of visual language — without it, nothing can be read."
           - Check padding, margins, and line height (1.4-1.6x for body copy).
           - Group related elements close; separate unrelated ones far (Gestalt Proximity).
           - Check spacing standards: Micro (4-8px), Component (16-24px), Section (48-80px).
           - Apply "The Breathing Test": Does the eye have a place to land, travel, and rest?
           
        2. Typography:
           - "Type is a beautiful group of letters, not a group of beautiful letters."
           - Check type scale and hierarchy (Display 48-72px+, H1 32-40px, H2 24-28px, Body 15-18px, Caption 11-13px).
           - Ensure no more than 2 typefaces and 2 weights are used.
           - Check line length (50-75 characters per line) and ensure body text is left-aligned (not justified).
           - Check for orphans, widows, and proper kerning.
           
        3. Color Theory & Application:
           - "Color is a power which directly influences the soul."
           - Check the 60-30-10 rule (60% dominant neutral, 30% secondary, 10% accent).
           - Verify contrast ratios (4.5:1 minimum for body text; 3:1 for large text).
           - Ensure no more than 3 colors in any single component or screen.
           - Check that hover and focus states have perceptible color change.
           
        4. Grid, Layout & Composition:
           - "Let the grid breathe. Structure is the skeleton; white space is the skin."
           - Check for underlying grid alignment (e.g., 8-point system, 12-column).
           - Evaluate compositional techniques: Rule of Thirds, Visual Weight Balance, F-Pattern and Z-Pattern.
           - Ensure related content lives together and hierarchy is established through size, weight, color, and position.
           
        5. Imagery & Iconography:
           - "An icon without a label is a puzzle. An icon with a label is a sign."
           - Check image quality, aspect ratios, and ensure no embedded text in images.
           - Verify a single icon system is used, icon weight matches typography, and icons have labels where necessary.
           - Check icon sizing (16px inline, 24px UI actions, 32px+ feature highlights).
           
        6. Interaction Design & Motion (Visual cues):
           - "Motion should serve purpose, not performance. Animate to communicate, not to impress."
           - Check for clear affordances (visible default, hover, active, focus, and disabled states).
           - Ensure touch targets are minimum 44x44px.
           - Evaluate loading and error state designs.

        Instructions:
        1. Evaluate the design strictly against the Design Excellence Guidelines listed above.
        2. Identify areas where the design excels and areas that violate these principles.
        3. Provide actionable, technical suggestions for improving the layout, spacing, typography, or color contrast based on the guidelines.
        4. LIMIT RESULTS: Limit your findings to the top 50 most critical design observations.
        
        Provide a JSON response with the following structure:
          {
            "summary": "A brief summary of the overall technical design quality and adherence to the Design Excellence Guidelines.",
            "results": [
              {
                "category": "Space" | "Typography" | "Color" | "Layout" | "Imagery" | "Interaction",
                "issue": "Description of the design observation or issue",
                "suggestion": "How to improve or capitalize on this",
                "severity": "Low" | "Medium" | "High"
              }
            ]
          }`;

        parts.push({ text: prompt });
        parts.push({
          inlineData: {
            mimeType: designFile.type,
            data: designBase64
          }
        });
        setCurrentContext({ base64Data: designBase64, mimeType: designFile.type });
      } else if (activeTab === 'video') {
        if (videoInputMode === 'url' && !videoUrl) throw new Error("Please enter a valid YouTube or video URL");
        if (videoInputMode === 'file' && !videoFile) throw new Error("Please upload a video file");

        const selectedPlatforms = Object.entries(videoPlatforms)
          .filter(([_, isSelected]) => isSelected)
          .map(([platform]) => platform === 'gmb' ? 'GMB' : platform === 'youtube' ? 'YouTube' : platform === 'linkedin' ? 'LinkedIn' : 'Facebook')
          .join(', ');

        const platformText = selectedPlatforms.length > 0 
          ? `This video will be uploaded to: ${selectedPlatforms}.` 
          : 'No specific platform provided.';

        prompt = `Analyze this video content.
        
        PLATFORM CONTEXT: ${platformText}
        Ensure the analysis is tailored to optimize for these platforms (e.g., readability at typical viewing sizes, pacing standards, audio requirements).

        VIDEO EXCELLENCE PRINCIPLES TO EVALUATE:
        
        1. Content & Messaging:
           - Check if the core message is clear, engaging, and suitable for the specified platform context.
           - Ensure facts/claims (if verifiable visually) appear consistent.
           - Check for storytelling arc (Hook, Body, Call to Action).

        2. Audio-Visual Relevance:
           - Evaluate the relevance of visuals to the spoken Audio/VO. Do the visuals effectively support the message?
           - Identify any jarring disconnects between what is being said and what is shown.

        3. Audio Quality & Mixing:
           - Check the ratio of background music to VoiceOver (VO). The VO should be distinctly clear, and the music should not overpower it.
           - Check for abrupt audio cuts, uneven volume levels, or distracting background noise.

        4. Video & Visual Quality (Including B-roll):
           - Check resolution, general lighting, and visual clarity. Point out pixelation, blurriness, or poor exposure if present.
           - Check framing, composition (e.g., Rule of Thirds), and camera stability.
           - Check B-roll quality. Suggest which B-roll sections can be improved, or where B-roll could be added to enhance the message.
           - Suggest parts that could benefit from animated illustrations or other visual enhancements.
           - If there are on-screen graphics (lower thirds, text), evaluate their legibility, safe-zone placement, and duration.
           
        5. Pacing & Editing:
           - Assess the rhythm of the editing. Does it feel too sluggish or too chaotic for the intended platforms?
           - Identify unnaturally long pauses or jarring jump cuts.
           
        Instructions:
        1. Evaluate the video strictly against the principles above.
        2. Identify where the video excels and where it fails.
        3. Provide actionable suggestions to improve.
        4. BE DESCRIPTIVE AND USE TIMESTAMPS: When commenting on specific scenes or sections, provide the exact formatting [MM:SS] if you can detect it. If exact timestamps aren't possible, forcefully describe what is happening visually or audibly (e.g. "At the scene where the doctor points at the chart...") so the editor knows exactly which part you are referencing.
        5. Categorize your findings: Use "High" or "Medium" severity for things that MUST or SHOULD be improved, and use "Low" severity for minor suggestions or nice-to-haves.
        6. LIMIT RESULTS: top 50 most critical issues.
        
        Provide a JSON response with the following structure:
          {
            "summary": "overall summary",
            "results": [
              {
                "category": "Content" | "Audio" | "Video Quality" | "Relevance" | "Pacing",
                "issue": "description",
                "suggestion": "how to fix",
                "severity": "Low" | "Medium" | "High"
              }
            ]
          }`;

        if (videoInputMode === 'url') {
          // Attempt to fetch URL metadata or transcript to ground the AI with real page context
          let scrapedText = "";
          try {
            if (videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be')) {
              try {
                const response = await axios.post('/api/fetch-youtube', { url: videoUrl });
                if (response.data && response.data.content) {
                  scrapedText = `Video Transcript Extract:\n${response.data.content.substring(0, 15000)}`;
                } else if (response.data && response.data.disabled) {
                  throw new Error("This YouTube video has transcripts disabled. Due to platform restrictions, we cannot analyze videos without transcripts from a URL. Please download the video and use the 'Upload File' mode to analyze it.");
                }
              } catch (ytError: any) {
                if (ytError.message && ytError.message.includes('YouTube video has transcripts disabled')) {
                  throw ytError; // rethrow to be caught by outer try-catch
                }
                console.warn("Could not fetch YouTube transcript, falling back to page text");
                const fallback = await axios.post('/api/fetch-url', { url: videoUrl });
                if (fallback.data && fallback.data.title) {
                  scrapedText = `Page Title: ${fallback.data.title}\n\nPage Content Extract: ${fallback.data.content ? fallback.data.content.substring(0, 5000) : ''}\n\nNote: Auto-generated transcript was disabled or unavailable.`;
                }
              }
            } else {
              const response = await axios.post('/api/fetch-url', { url: videoUrl });
              if (response.data && response.data.title) {
                scrapedText = `Page Title: ${response.data.title}\n\nPage Content Extract: ${response.data.content ? response.data.content.substring(0, 5000) : ''}`;
              }
            }
          } catch (e: any) {
            if (e.message && e.message.includes('transcripts disabled')) {
              throw e; // Bubble up completely to abort analysis
            }
            console.warn("Could not fetch video URL metadata/transcript", e);
          }
          
          prompt = prompt + `\n\nAnalyze this video URL: ${videoUrl}\n\nScraped Context (Transcript or Webpage text, if available):\n${scrapedText}\n\nCRITICAL INSTRUCTION: If you have a transcript above, perform a deep content analysis on the pacing, messaging, and audio cues based on the text. Address any verbal mistakes or lack of clarity. If there is NO transcript and you cannot view the video natively, DO NOT hallucinate. Simply state that the video cannot be accessed directly via URL, and advise the user to upload the video file directly for pacing, visual, and audio analysis.`;
          parts.push({ text: prompt });
          setCurrentContext({ text: videoUrl + '\n' + scrapedText });
        } else if (videoFile) {
          // Warning: large video files inline might be rejected by the proxy, but we attempt.
          const videoBase64 = videoFileData || await readFileAsBase64(videoFile);
          parts.push({ text: prompt });
          parts.push({
            inlineData: {
              mimeType: videoFile.type,
              data: videoBase64
            }
          });
          setCurrentContext({ base64Data: videoBase64, mimeType: videoFile.type });
        }
      } else {
        throw new Error("Please provide the required input for the selected tab.");
      }

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: { role: "user", parts },
        config: {
          responseMimeType: "application/json",
          maxOutputTokens: 8192
        }
      });

      const responseText = response.text;
      if (!responseText) throw new Error("No response from AI");
      
      const parsedResults = JSON.parse(responseText) as AnalysisResponse;
      
      const pageId = activeTab === 'url' ? url 
        : activeTab === 'design' ? `Design QA: ${designFile?.name}` 
        : activeTab === 'video' ? `Video QA: ${videoInputMode === 'url' ? videoUrl : videoFile?.name}`
        : (file?.name || 'Unknown File');
      
      const newItems: HistoryItem[] = (parsedResults.results || []).map(r => ({
        ...r,
        id: generateId(r),
        isChecked: false,
        timestamp: Date.now()
      }));

      setCurrentAnalysis({
        id: pageId,
        type: activeTab,
        lastUpdated: Date.now(),
        summary: parsedResults.summary,
        items: newItems
      });
      
      setChatMessages([]);

    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred during analysis.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !currentAnalysis || !currentContext) return;

    const userMessage = chatInput.trim();
    setChatInput('');
    setChatMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setIsChatting(true);

    try {
      const ai = getGeminiClient();
      let parts: any[] = [];

      let prompt = `You are a QA assistant. The user is asking a follow-up question about the current analysis.
      
      User Question: "${userMessage}"
      
      Current Findings:
      ${JSON.stringify(currentAnalysis.items.map(i => ({ category: i.category, issue: i.issue, suggestion: i.suggestion })), null, 2)}
      
      Please review the content again based on the user's question.
      Provide a JSON response with the following structure:
      {
        "chatResponse": "A concise response to the user's question (e.g., 'Updated the findings with errors', 'Yes, photos are clear')",
        "newResults": [
          {
            "category": "Spelling" | "Grammar" | "Alignment" | "Visuals" | "Content" | "Space" | "Typography" | "Color" | "Layout" | "Imagery" | "Interaction" | "Other",
            "issue": "Description of the new issue found",
            "suggestion": "How to fix it",
            "severity": "Low" | "Medium" | "High"
          }
        ]
      }
      If no new issues are found, return an empty array for newResults.`;

      parts.push({ text: prompt });

      if (currentContext.text) {
        parts.push({ text: `\n\nContent:\n${currentContext.text}` });
      } else if (currentContext.base64Data && currentContext.mimeType) {
        parts.push({
          inlineData: {
            mimeType: currentContext.mimeType,
            data: currentContext.base64Data
          }
        });
      }

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: { role: "user", parts },
        config: {
          responseMimeType: "application/json",
          maxOutputTokens: 8192
        }
      });

      const responseText = response.text;
      if (!responseText) throw new Error("No response from AI");
      
      const parsed = JSON.parse(responseText) as { chatResponse: string, newResults: QAResult[] };
      
      setChatMessages(prev => [...prev, { role: 'assistant', text: parsed.chatResponse }]);
      
      if (parsed.newResults && parsed.newResults.length > 0) {
        const newItems = parsed.newResults.map(r => ({
          ...r,
          id: generateId(r),
          isChecked: false,
          timestamp: Date.now()
        }));
        
        setCurrentAnalysis(prev => {
          if (!prev) return prev;
          
          const existingIds = new Set(prev.items.map(i => i.id));
          const uniqueNewItems = newItems.filter(i => !existingIds.has(i.id));
          
          return {
            ...prev,
            items: [...prev.items, ...uniqueNewItems]
          };
        });
      }

    } catch (err: any) {
      console.error(err);
      setChatMessages(prev => [...prev, { role: 'assistant', text: "Sorry, I encountered an error while processing your request." }]);
    } finally {
      setIsChatting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0 text-center md:text-left">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900">Marketing QA 4.4</h1>
          <p className="text-lg text-slate-600 max-w-2xl mt-2">
            Automated quality assurance for your webpages and designs. Check for spelling, grammar, alignment, and visual consistency in seconds.
          </p>
        </div>
        {quote && (
          <div className="text-blue-600 dark:text-blue-400 font-medium bg-blue-50 dark:bg-blue-900/30 px-4 py-2 rounded-xl text-sm shadow-sm md:max-w-xs text-right whitespace-normal">
            👋 Hello User! <br/> <span className="font-normal italic">"{quote}"</span>
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-[1fr_350px] gap-8 items-start">
        {/* Sidebar: Chat */}
        <div className="space-y-4 sticky top-6 max-h-[calc(100vh-2rem)] flex flex-col order-last lg:order-last">
          <Card className="flex-1 flex flex-col min-h-0">
            <CardHeader className="pb-3 border-b shrink-0">
              <CardTitle className="text-lg flex items-center gap-2">
                <MessageSquare className="w-5 h-5" />
                QA Assistant
              </CardTitle>
              <CardDescription>Ask questions about the current analysis</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto p-4 space-y-4 min-h-[300px]">
              {!currentAnalysis ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 text-sm text-center">
                  <MessageSquare className="w-8 h-8 mb-2 opacity-50" />
                  <p>Run an analysis first to start chatting.</p>
                </div>
              ) : chatMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 text-sm text-center">
                  <p>Ask me to check specific things like "Are the alignments okay?" or "Are there any blurry areas?"</p>
                </div>
              ) : (
                chatMessages.map((msg, idx) => (
                  <div key={idx} className={cn("flex", msg.role === 'user' ? "justify-end" : "justify-start")}>
                    <div className={cn(
                      "max-w-[85%] rounded-lg px-3 py-2 text-sm",
                      msg.role === 'user' ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-800"
                    )}>
                      {msg.text}
                    </div>
                  </div>
                ))
              )}
              {isChatting && (
                <div className="flex justify-start">
                  <div className="bg-slate-100 text-slate-800 rounded-lg px-3 py-2 text-sm flex items-center gap-2">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Thinking...
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </CardContent>
            <div className="p-3 border-t bg-slate-50 rounded-b-xl">
              <form onSubmit={handleChatSubmit} className="flex gap-2">
                <Input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask a question..."
                  disabled={!currentAnalysis || isChatting}
                  className="flex-1"
                />
                <Button 
                  type="submit" 
                  size="icon" 
                  disabled={!currentAnalysis || isChatting || !chatInput.trim()}
                  className="bg-blue-600 hover:bg-blue-700 text-white shrink-0"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </form>
            </div>
          </Card>

          {/* See What's New Dropdown */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm shrink-0">
            <button 
              onClick={() => setIsWhatsNewOpen(!isWhatsNewOpen)}
              className="w-full flex items-center justify-between p-4 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <span>See what's new</span>
              {isWhatsNewOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
            <AnimatePresence>
              {isWhatsNewOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="border-t border-slate-100 dark:border-slate-800"
                >
                  <div className="p-4 text-sm text-slate-600 dark:text-slate-400 space-y-2">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">v4.4 Updates (April 2026)</p>
                    <ul className="list-disc pl-4 space-y-1">
                      <li>Upgraded Video QA: Demands timestamps or descriptive scene cues for better editing feedback.</li>
                      <li>Added express endpoint to automatically fetch YouTube Transcripts for URL-based Video QA!</li>
                      <li>Added explicit Video Processing State: Videos now finish reading to memory before analyzing, preventing UI stutter.</li>
                      <li>Restored Brand Context specifically for Webpage and Document QA modules.</li>
                      <li>Upgraded Video QA: Now explicitly categorizes improvements vs minor suggestions.</li>
                      <li>Added explicit Platform Checklist (YouTube, GMB, LinkedIn, Facebook) for Video QA.</li>
                      <li>Added Video QA context (audio, video, B-roll, pacing analysis).</li>
                      <li>Added "Email Newsletter" to platform context.</li>
                      <li>Improved overarching UI Layout.</li>
                    </ul>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Main Content */}
        <div className="space-y-8">
          {/* Input Section */}
          <Card className="h-fit">
            <CardHeader>
              <CardTitle>New Analysis</CardTitle>
              <CardDescription>Choose how you want to provide content for analysis.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
            <div className="flex space-x-4 p-1 bg-slate-100 rounded-lg">
              <button
                onClick={() => setActiveTab('url')}
                className={cn(
                  "flex-1 py-2 px-4 rounded-md text-sm font-medium transition-all",
                  activeTab === 'url' ? "bg-white shadow-sm text-slate-900" : "text-slate-500 hover:text-slate-900"
                )}
              >
                <div className="flex items-center justify-center gap-2">
                  <Globe className="w-4 h-4" />
                  <span>Webpage QA</span>
                </div>
              </button>
              <button
                onClick={() => setActiveTab('file')}
                className={cn(
                  "flex-1 py-2 px-4 rounded-md text-sm font-medium transition-all",
                  activeTab === 'file' ? "bg-white shadow-sm text-slate-900" : "text-slate-500 hover:text-slate-900"
                )}
              >
                <div className="flex items-center justify-center gap-2">
                  <Upload className="w-4 h-4" />
                  <span>Content QA</span>
                </div>
              </button>
              <button
                onClick={() => setActiveTab('design')}
                className={cn(
                  "flex-1 py-2 px-4 rounded-md text-sm font-medium transition-all",
                  activeTab === 'design' ? "bg-white shadow-sm text-slate-900" : "text-slate-500 hover:text-slate-900"
                )}
              >
                <div className="flex items-center justify-center gap-2">
                  <ImageIcon className="w-4 h-4" />
                  <span>Design QA</span>
                </div>
              </button>
              <button
                onClick={() => setActiveTab('video')}
                className={cn(
                  "flex-1 py-2 px-4 rounded-md text-sm font-medium transition-all",
                  activeTab === 'video' ? "bg-white shadow-sm text-slate-900" : "text-slate-500 hover:text-slate-900"
                )}
              >
                <div className="flex items-center justify-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2" ry="2"/></svg>
                  <span>Video QA</span>
                </div>
              </button>
            </div>

            {activeTab === 'design' && (
              <div className="space-y-3">
                <Label>Platform Context</Label>
                <select
                  value={platformContext}
                  onChange={(e) => setPlatformContext(e.target.value)}
                  className="w-full p-2 border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-slate-900 dark:text-slate-100"
                >
                  <option value="Social Media (LinkedIn, Facebook, GMB, Youtube Community)">Social Media (LinkedIn, Facebook, GMB, Youtube Community)</option>
                  <option value="Cutsheet (Prints/Brochure/Digital)">Cutsheet (Prints/Brochure/Digital)</option>
                  <option value="Event Panel (Large Print 8x10ft, 8x20ft)">Event Panel (Large Print 8x10ft, 8x20ft)</option>
                  <option value="Website photo">Website photo</option>
                  <option value="Web design">Web design</option>
                  <option value="package label">Package label</option>
                  <option value="lanyard design">Lanyard design</option>
                  <option value="Email Newsletter">Email Newsletter</option>
                </select>
              </div>
            )}

            {(activeTab === 'url' || activeTab === 'file') && (
              <div className="space-y-3">
                <Label>Brand Context (Optional)</Label>
                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input 
                      type="radio" 
                      name="brandContext" 
                      value="none" 
                      checked={brandContext === 'none'} 
                      onChange={() => setBrandContext('none')}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-slate-700 dark:text-slate-300">None</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input 
                      type="radio" 
                      name="brandContext" 
                      value="enterprise" 
                      checked={brandContext === 'enterprise'} 
                      onChange={() => setBrandContext('enterprise')}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-slate-700 dark:text-slate-300">Enterprise Solutions</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input 
                      type="radio" 
                      name="brandContext" 
                      value="clinic" 
                      checked={brandContext === 'clinic'} 
                      onChange={() => setBrandContext('clinic')}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-slate-700 dark:text-slate-300">Clinic Solutions (SME)</span>
                  </label>
                </div>
              </div>
            )}

            <AnimatePresence mode="wait">
              {activeTab === 'url' ? (
                <motion.div
                  key="url-input"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-4"
                >
                  <div className="bg-blue-50/50 dark:bg-blue-900 p-4 rounded-lg border border-blue-100 dark:border-blue-800 mb-4">
                    <p className="text-sm text-blue-800 dark:text-blue-200">
                      <strong>Live URL QA:</strong> Analyzes a live webpage for spelling, grammar, tone, and brand consistency. It fetches the text content directly from the provided URL.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="url">Website URL</Label>
                    <Input
                      id="url"
                      placeholder="https://example.com"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                    />
                    <p className="text-xs text-slate-500">
                      We'll fetch the text content for spelling and grammar checks. For visual checks, please upload a screenshot.
                    </p>
                  </div>
                </motion.div>
              ) : activeTab === 'file' ? (
                <motion.div
                  key="file-input"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-4"
                >
                  <div className="bg-blue-50/50 dark:bg-blue-900 p-4 rounded-lg border border-blue-100 dark:border-blue-800 mb-4">
                    <p className="text-sm text-blue-800 dark:text-blue-200">
                      <strong>Static File QA:</strong> Upload an image or PDF to check for visual alignment, spelling, grammar, and overall layout consistency.
                    </p>
                  </div>
                  <div
                    className="border-2 border-dashed border-slate-200 rounded-xl p-8 text-center hover:bg-slate-50 transition-colors cursor-pointer"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <input
                      type="file"
                      ref={fileInputRef}
                      className="hidden"
                      accept="image/*,application/pdf"
                      onChange={handleFileChange}
                    />
                    {preview ? (
                      <div className="relative inline-block">
                        <img src={preview} alt="Preview" className="max-h-48 rounded-lg shadow-md" />
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setFile(null);
                            setPreview(null);
                          }}
                          className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full hover:bg-red-600"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="w-12 h-12 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mx-auto">
                          <ImageIcon className="w-6 h-6" />
                        </div>
                        <div className="text-sm font-medium text-slate-900">Click to upload or drag and drop</div>
                        <div className="text-xs text-slate-500">PNG, JPG, PDF up to 10MB</div>
                      </div>
                    )}
                  </div>
                  {file && !preview && (
                    <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-lg text-sm text-slate-700">
                      <FileText className="w-4 h-4" />
                      <span className="truncate">{file.name}</span>
                      <button onClick={() => setFile(null)} className="ml-auto text-slate-400 hover:text-red-500">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </motion.div>
              ) : activeTab === 'design' ? (
                <motion.div
                  key="design-input"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-4"
                >
                  <div className="bg-blue-50/50 dark:bg-blue-900 p-4 rounded-lg border border-blue-100 dark:border-blue-800 mb-4">
                    <p className="text-sm text-blue-800 dark:text-blue-200">
                      <strong>Design QA:</strong> Evaluates a design mockup against strict design excellence guidelines, checking typography, spacing, color theory, and visual hierarchy.
                    </p>
                  </div>
                  <div
                    className="border-2 border-dashed border-slate-200 rounded-xl p-8 text-center hover:bg-slate-50 transition-colors cursor-pointer"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                        const selectedFile = e.dataTransfer.files[0];
                        setDesignFile(selectedFile);
                        if (selectedFile.type.startsWith('image/')) {
                          const reader = new FileReader();
                          reader.onloadend = () => setDesignPreview(reader.result as string);
                          reader.readAsDataURL(selectedFile);
                        } else {
                          setDesignPreview(null);
                        }
                        setError(null);
                      }
                    }}
                  >
                    <input
                      type="file"
                      className="hidden"
                      id="design-file-upload"
                      accept="image/*,application/pdf"
                      onChange={handleDesignFileChange}
                    />
                    <label htmlFor="design-file-upload" className="cursor-pointer block w-full h-full">
                      {designPreview ? (
                        <div className="relative inline-block">
                          <img src={designPreview} alt="Design Preview" className="max-h-48 rounded-lg shadow-md" />
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setDesignFile(null);
                              setDesignPreview(null);
                            }}
                            className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full hover:bg-red-600"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="w-12 h-12 bg-purple-50 text-purple-500 rounded-full flex items-center justify-center mx-auto">
                            <ImageIcon className="w-6 h-6" />
                          </div>
                          <div className="text-sm font-medium text-slate-900">Upload design mockup for Excellence QA</div>
                          <div className="text-xs text-slate-500">PNG, JPG, PDF up to 10MB</div>
                        </div>
                      )}
                    </label>
                  </div>
                  {designFile && !designPreview && (
                    <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-lg text-sm text-slate-700">
                      <FileText className="w-4 h-4" />
                      <span className="truncate">{designFile.name}</span>
                      <button onClick={() => setDesignFile(null)} className="ml-auto text-slate-400 hover:text-red-500">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </motion.div>
              ) : activeTab === 'video' ? (
                <motion.div
                  key="video-input"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-4"
                >
                  <div className="bg-blue-50/50 dark:bg-blue-900 p-4 rounded-lg border border-blue-100 dark:border-blue-800 mb-4">
                    <p className="text-sm text-blue-800 dark:text-blue-200">
                      <strong>Video QA:</strong> Analyzes video content for pacing, relevance, audio balance, and overall quality against platform standards. 
                      You can provide a YouTube link or upload a video directly. <br/><br/><span className="text-amber-600 font-semibold dark:text-amber-400">Not functional, still on work.</span>
                    </p>
                  </div>
                  
                  <div className="flex items-center gap-4 mb-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input 
                        type="radio" 
                        name="videoInput" 
                        value="url" 
                        checked={videoInputMode === 'url'} 
                        onChange={() => setVideoInputMode('url')}
                        className="text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm font-medium">YouTube / Video URL</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input 
                        type="radio" 
                        name="videoInput" 
                        value="file" 
                        checked={videoInputMode === 'file'} 
                        onChange={() => setVideoInputMode('file')}
                        className="text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm font-medium">Upload File</span>
                    </label>
                  </div>

                  <div className="space-y-2 mb-4">
                    <Label>This will be uploaded to:</Label>
                    <div className="flex flex-wrap gap-4">
                      {Object.entries(videoPlatforms).map(([key, value]) => (
                        <label key={key} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={value}
                            onChange={(e) => setVideoPlatforms(prev => ({ ...prev, [key]: e.target.checked }))}
                            className="rounded text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-sm text-slate-700 dark:text-slate-300">
                            {key === 'gmb' ? 'GMB' : key === 'youtube' ? 'YouTube' : key === 'linkedin' ? 'LinkedIn' : 'Facebook'}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {videoInputMode === 'url' ? (
                    <div className="space-y-2">
                      <Label htmlFor="videoUrl">Video URL</Label>
                      <Input
                        id="videoUrl"
                        placeholder="https://www.youtube.com/watch?v=..."
                        value={videoUrl}
                        onChange={(e) => setVideoUrl(e.target.value)}
                      />
                      <p className="text-xs text-slate-500">
                        Provide a YouTube link. We will automatically fetch the video's transcript (if available) for content and messaging analysis. <br />Note: For visual/frame-by-frame analysis, please upload the video file instead.
                      </p>
                    </div>
                  ) : (
                    <div
                      className="border-2 border-dashed border-slate-200 rounded-xl p-8 text-center hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <input
                        type="file"
                        className="hidden"
                        id="video-file-upload"
                        accept="video/mp4,video/webm,video/quicktime"
                        onChange={handleVideoFileChange}
                      />
                      <label htmlFor="video-file-upload" className="cursor-pointer block w-full h-full">
                        {videoPreview ? (
                          <div className="relative inline-block">
                            <video src={videoPreview} controls className="max-h-48 rounded-lg shadow-md" />
                            <button
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setVideoFile(null);
                                setVideoPreview(null);
                              }}
                              className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full hover:bg-red-600"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="w-12 h-12 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto">
                              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2" ry="2"/></svg>
                            </div>
                            <div className="text-sm font-medium text-slate-900">Upload video for QA</div>
                            <div className="text-xs text-slate-500">MP4, WEBM, MOV (Max 20MB)</div>
                          </div>
                        )}
                      </label>
                    </div>
                  )}
                  {videoFile && videoInputMode === 'file' && (
                    <div className="flex items-center gap-2 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg text-sm text-slate-700 dark:text-slate-300">
                      {isVideoUploading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                          <span className="truncate">Processing {videoFile.name}...</span>
                        </>
                      ) : (
                        <>
                          <FileText className="w-4 h-4 text-green-500" />
                          <span className="truncate">{videoFile.name} (Ready)</span>
                        </>
                      )}
                    </div>
                  )}
                </motion.div>
              ) : null}
            </AnimatePresence>

            {error && (
              <div className="p-4 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg text-sm flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button
              className="w-full bg-blue-600 hover:bg-blue-700 text-white"
              size="lg"
              onClick={analyzeContent}
              disabled={isAnalyzing ||
                isVideoUploading ||
                (activeTab === 'url' && !url) || 
                (activeTab === 'file' && !file) || 
                (activeTab === 'design' && !designFile) ||
                (activeTab === 'video' && videoInputMode === 'url' && !videoUrl) ||
                (activeTab === 'video' && videoInputMode === 'file' && !videoFile)
              }
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Analyzing...
                </>
              ) : isVideoUploading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Processing Video Upload...
                </>
              ) : (
                <>
                  Run QA Analysis
                </>
              )}
            </Button>
            </CardContent>
          </Card>

          {/* Results Section */}
          <div className="space-y-6">
            {currentAnalysis ? (
              <motion.div
                key={currentAnalysis.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-6"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold text-slate-900 truncate max-w-lg" title={currentAnalysis.id}>
                    {currentAnalysis.id}
                  </h2>
                  <div className="text-sm text-slate-500">
                    {currentAnalysis.items.filter(i => i.isChecked).length} / {currentAnalysis.items.length} resolved
                  </div>
                </div>

                <Card className="bg-neutral-900 text-white border-none">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <CheckCircle className="w-6 h-6 text-emerald-400" />
                      Latest Analysis Summary
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-slate-300 leading-relaxed">
                      {currentAnalysis.summary || "No summary available."}
                    </p>
                  </CardContent>
                </Card>

                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-slate-900">Detailed Findings</h3>
                  {currentAnalysis.items.length === 0 ? (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex flex-col items-center justify-center p-12 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-900/30 rounded-xl text-center"
                    >
                      <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-900/40 rounded-full flex items-center justify-center mb-6">
                        <CheckCircle className="w-10 h-10 text-emerald-600" />
                      </div>
                      <h4 className="text-2xl font-bold text-emerald-900 mb-2">No Issues Found!</h4>
                      <p className="text-emerald-700 max-w-md">
                        Your content looks great. We didn't find any spelling, grammar, or significant quality issues. Good to go!
                      </p>
                    </motion.div>
                  ) : currentAnalysis.items.every(i => i.isChecked) ? (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex flex-col items-center justify-center p-12 bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-900/30 rounded-xl text-center"
                    >
                      <div className="w-20 h-20 bg-blue-100 dark:bg-blue-900/40 rounded-full flex items-center justify-center mb-6">
                        <CheckCircle className="w-10 h-10 text-blue-600" />
                      </div>
                      <h4 className="text-2xl font-bold text-blue-900 mb-2">All Issues Resolved!</h4>
                      <p className="text-blue-700 max-w-md">
                        You've addressed all the flagged items. Great work!
                      </p>
                    </motion.div>
                  ) : (
                    currentAnalysis.items.map((result) => {
                      const isChecked = result.isChecked;
                      return (
                        <motion.div
                          key={result.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                        >
                          <div 
                            className={cn(
                              "group relative transition-all duration-200",
                              isChecked ? "opacity-60" : "opacity-100"
                            )}
                          >
                            <Card 
                              className={cn(
                                "border-l-4 transition-colors cursor-pointer hover:shadow-md",
                                isChecked ? "border-l-slate-300 bg-slate-50" : "border-l-blue-500 bg-white"
                              )}
                              onClick={() => toggleItem(result.id)}
                            >
                              <CardContent className="pt-6 pr-12">
                                <div className="flex items-start gap-4">
                                  <div className={cn(
                                    "mt-1 w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors",
                                    isChecked 
                                      ? "bg-emerald-500 border-emerald-500 text-white" 
                                      : "border-slate-300 group-hover:border-blue-400 bg-white"
                                  )}>
                                    {isChecked && <CheckCircle className="w-4 h-4" />}
                                  </div>
                                  
                                  <div className="space-y-1 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className={cn(
                                        "px-2 py-1 rounded-full text-xs font-medium transition-colors",
                                        isChecked 
                                          ? "bg-slate-200 text-slate-500"
                                          : result.category === 'Spelling' ? "bg-purple-100 text-purple-700"
                                          : result.category === 'Grammar' ? "bg-indigo-100 text-indigo-700"
                                          : result.category === 'Design' ? "bg-pink-100 text-pink-700"
                                          : result.category === 'Visuals' ? "bg-pink-100 text-pink-700"
                                          : result.category === 'Alignment' ? "bg-orange-100 text-orange-700"
                                          : result.category === 'Added' ? "bg-emerald-100 text-emerald-700"
                                          : result.category === 'Removed' ? "bg-red-100 text-red-700"
                                          : result.category === 'Modified' ? "bg-blue-100 text-blue-700"
                                          : result.category === 'Space' ? "bg-cyan-100 text-cyan-700"
                                          : result.category === 'Typography' ? "bg-violet-100 text-violet-700"
                                          : result.category === 'Color' ? "bg-rose-100 text-rose-700"
                                          : result.category === 'Layout' ? "bg-amber-100 text-amber-700"
                                          : result.category === 'Imagery' ? "bg-fuchsia-100 text-fuchsia-700"
                                          : result.category === 'Interaction' ? "bg-teal-100 text-teal-700"
                                          : "bg-slate-100 text-slate-700"
                                      )}>
                                        {result.category}
                                      </span>
                                      <span className={cn(
                                        "px-2 py-1 rounded-full text-xs font-medium transition-colors",
                                        isChecked
                                          ? "bg-slate-200 text-slate-500"
                                          : result.severity === 'High' ? "bg-red-100 text-red-700"
                                          : result.severity === 'Medium' ? "bg-yellow-100 text-yellow-700"
                                          : "bg-green-100 text-green-700"
                                      )}>
                                        {result.severity} Priority
                                      </span>
                                    </div>
                                    
                                    <h4 className={cn(
                                      "font-medium text-slate-900 transition-all",
                                      isChecked && "line-through text-slate-500"
                                    )}>
                                      {result.issue}
                                    </h4>
                                    
                                    <p className={cn(
                                      "text-sm mt-2 transition-colors",
                                      isChecked ? "text-slate-400" : "text-slate-600"
                                    )}>
                                      <span className="font-semibold">Suggestion: </span>
                                      {result.suggestion}
                                    </p>
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          </div>
                        </motion.div>
                      );
                    })
                  )}
                </div>
              </motion.div>
            ) : (
              <div className="h-full min-h-[400px] flex flex-col items-center justify-center text-slate-400 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-neutral-900">
                <Info className="w-12 h-12 mb-4 opacity-50" />
                <p className="text-lg font-medium">Ready to Analyze</p>
                <p className="text-sm max-w-xs text-center mt-2">
                  Run a new analysis to see results here.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
