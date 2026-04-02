import { useState, useEffect, createContext, useContext } from 'react';
import { Rnd } from 'react-rnd';
import { 
  Plus, 
  LayoutDashboard, 
  Image as ImageIcon, 
  Video, 
  Settings, 
  LogOut, 
  PlusCircle, 
  Sparkles, 
  Send, 
  Loader2, 
  ChevronRight, 
  Globe, 
  Palette, 
  Users, 
  MessageSquare, 
  Trash2, 
  Download, 
  Edit3,
  CheckCircle2,
  AlertCircle,
  Music
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI, Type, Modality, GenerateContentResponse, ThinkingLevel } from "@google/genai";
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut, 
  User 
} from 'firebase/auth';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  onSnapshot, 
  orderBy, 
  doc, 
  deleteDoc, 
  updateDoc,
  Timestamp,
  getDocFromServer
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Toaster } from '@/components/ui/sonner';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

// --- Types ---

interface Brand {
  id: string;
  name: string;
  logoUrl?: string;
  description?: string;
  primaryColor?: string;
  secondaryColor?: string;
  targetAudience?: string;
  toneOfVoice?: string;
  authorId: string;
  createdAt: any;
}

interface GeneratedContent {
  id: string;
  brandId: string;
  type: 'post' | 'ad';
  content: string;
  imageUrl?: string;
  videoUrl?: string;
  platform: string;
  status: string;
  authorId: string;
  createdAt: any;
  headline?: string;
  body?: string;
  callToAction?: string;
}

// --- Contexts ---

const AuthContext = createContext<{ user: User | null; loading: boolean }>({ user: null, loading: true });
const BrandContext = createContext<{ 
  brands: Brand[]; 
  selectedBrand: Brand | null; 
  setSelectedBrand: (brand: Brand | null) => void;
  loading: boolean;
}>({ brands: [], selectedBrand: null, setSelectedBrand: () => {}, loading: true });

// --- Components ---

const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  return <AuthContext.Provider value={{ user, loading }}>{children}</AuthContext.Provider>;
};

const BrandProvider = ({ children }: { children: React.ReactNode }) => {
  const { user } = useContext(AuthContext);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [selectedBrand, setSelectedBrand] = useState<Brand | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setBrands([]);
      setSelectedBrand(null);
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'brands'),
      where('authorId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const brandsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Brand));
      setBrands(brandsData);
      if (brandsData.length > 0 && !selectedBrand) {
        setSelectedBrand(brandsData[0]);
      }
      setLoading(false);
    }, (error) => {
      console.error("Firestore Error (Brands):", error);
      toast.error("Failed to load brands");
    });

    return unsubscribe;
  }, [user]);

  return (
    <BrandContext.Provider value={{ brands, selectedBrand, setSelectedBrand, loading }}>
      {children}
    </BrandContext.Provider>
  );
};

const LoginPage = () => {
  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      toast.success("Logged in successfully");
    } catch (error) {
      console.error("Login Error:", error);
      toast.error("Failed to login");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-950 text-white p-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full text-center space-y-8"
      >
        <div className="space-y-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-indigo-600 mb-4">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-4xl font-bold tracking-tight">BrandPulse AI</h1>
          <p className="text-zinc-300">Professional social media post and ad generator for multi-brand management.</p>
        </div>
        
        <Button 
          onClick={handleLogin}
          className="w-full h-12 bg-white text-black hover:bg-zinc-200 font-semibold text-lg rounded-xl transition-all"
        >
          <Globe className="mr-2 w-5 h-5" />
          Continue with Google
        </Button>
        
        <p className="text-xs text-zinc-400">
          By continuing, you agree to our Terms of Service and Privacy Policy.
        </p>
      </motion.div>
    </div>
  );
};

const BrandForm = ({ brand, onSuccess }: { brand?: Brand, onSuccess?: () => void }) => {
  const { user } = useContext(AuthContext);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: brand?.name || '',
    logoUrl: brand?.logoUrl || '',
    description: brand?.description || '',
    primaryColor: brand?.primaryColor || '#4f46e5',
    secondaryColor: brand?.secondaryColor || '#10b981',
    targetAudience: brand?.targetAudience || '',
    toneOfVoice: brand?.toneOfVoice || 'Professional'
  });

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, logoUrl: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);

    try {
      if (brand) {
        await updateDoc(doc(db, 'brands', brand.id), {
          ...formData,
          updatedAt: Timestamp.now()
        });
        toast.success("Brand updated");
      } else {
        await addDoc(collection(db, 'brands'), {
          ...formData,
          authorId: user.uid,
          createdAt: Timestamp.now()
        });
        toast.success("Brand created");
      }
      onSuccess?.();
    } catch (error) {
      console.error("Brand Save Error:", error);
      toast.error("Failed to save brand");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <label className="text-sm font-semibold text-zinc-300">Brand Name</label>
        <Input 
          required 
          value={formData.name} 
          onChange={e => setFormData({ ...formData, name: e.target.value })} 
          placeholder="e.g. Acme Corp"
          className="bg-zinc-900 border-zinc-800 text-zinc-200 placeholder:text-zinc-600"
        />
      </div>
      <div className="space-y-2">
        <label className="text-sm font-semibold text-zinc-300">Brand Logo</label>
        <div className="flex items-center gap-4">
          {formData.logoUrl && (
            <img src={formData.logoUrl} alt="Logo Preview" className="w-12 h-12 rounded-lg object-contain bg-zinc-900 border border-zinc-800" />
          )}
          <Input 
            type="file" 
            accept="image/*" 
            onChange={handleLogoUpload}
            className="bg-zinc-900 border-zinc-800 text-zinc-200 file:bg-zinc-800 file:text-zinc-100 file:border-0 file:rounded-md file:px-2 file:py-1 file:mr-2 hover:file:bg-zinc-700 cursor-pointer"
          />
        </div>
      </div>
      <div className="space-y-2">
        <label className="text-sm font-semibold text-zinc-300">Description</label>
        <Textarea 
          value={formData.description} 
          onChange={e => setFormData({ ...formData, description: e.target.value })} 
          placeholder="What does your brand do?"
          className="bg-zinc-900 border-zinc-800 text-zinc-200 placeholder:text-zinc-600"
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm font-semibold text-zinc-300">Primary Color</label>
          <div className="flex gap-2">
            <Input 
              type="color" 
              value={formData.primaryColor} 
              onChange={e => setFormData({ ...formData, primaryColor: e.target.value })} 
              className="w-12 h-10 p-1 bg-zinc-900 border-zinc-800"
            />
            <Input 
              value={formData.primaryColor} 
              onChange={e => setFormData({ ...formData, primaryColor: e.target.value })} 
              className="bg-zinc-900 border-zinc-800 text-zinc-200"
            />
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-semibold text-zinc-300">Tone of Voice</label>
          <Select 
            value={formData.toneOfVoice} 
            onValueChange={v => setFormData({ ...formData, toneOfVoice: v })}
          >
            <SelectTrigger className="bg-zinc-900 border-zinc-800 text-zinc-200">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-zinc-950 border-zinc-800 text-zinc-200">
              <SelectItem value="Professional">Professional</SelectItem>
              <SelectItem value="Playful">Playful</SelectItem>
              <SelectItem value="Luxury">Luxury</SelectItem>
              <SelectItem value="Minimalist">Minimalist</SelectItem>
              <SelectItem value="Bold">Bold</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <label className="text-sm font-semibold text-zinc-300">Target Audience</label>
        <Input 
          value={formData.targetAudience} 
          onChange={e => setFormData({ ...formData, targetAudience: e.target.value })} 
          placeholder="e.g. Tech-savvy millennials"
          className="bg-zinc-900 border-zinc-800 text-zinc-200 placeholder:text-zinc-600"
        />
      </div>
      <Button type="submit" disabled={loading} className="w-full bg-indigo-600 hover:bg-indigo-700">
        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {brand ? 'Update Brand' : 'Create Brand'}
      </Button>
    </form>
  );
};

const Generator = () => {
  const { user } = useContext(AuthContext);
  const { selectedBrand } = useContext(BrandContext);
  const [type, setType] = useState<'post' | 'ad'>('post');
  const [platform, setPlatform] = useState('instagram');
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [imagePrompt, setImagePrompt] = useState('');
  const [productImage, setProductImage] = useState<string | null>(null);
  const [generatingImage, setGeneratingImage] = useState(false);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [generatedImageMediaId, setGeneratedImageMediaId] = useState<string | null>(null);
  const [compositedImageUrl, setCompositedImageUrl] = useState<string | null>(null);
  const [logoCorner, setLogoCorner] = useState<'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'>('bottom-right');
  const [showLogoOnImage, setShowLogoOnImage] = useState(true);
  const [generatingVideo, setGeneratingVideo] = useState(false);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [enhancingTopic, setEnhancingTopic] = useState(false);
  const [enhancingImage, setEnhancingImage] = useState(false);

  // New features state
  const [imageSize, setImageSize] = useState<"1K" | "2K" | "4K">("1K");
  const [aspectRatio, setAspectRatio] = useState<string>("1:1");
  const [useSearch, setUseSearch] = useState(false);
  const [useThinking, setUseThinking] = useState(false);
  const [analyzingImage, setAnalyzingImage] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [generatingMusic, setGeneratingMusic] = useState(false);
  const [generatedMusicUrl, setGeneratedMusicUrl] = useState<string | null>(null);
  const [musicPrompt, setMusicPrompt] = useState('');
  const [musicType, setMusicType] = useState<'clip' | 'pro'>('clip');
  const [videoPrompt, setVideoPrompt] = useState('');
  const [endFrameImage, setEndFrameImage] = useState<string | null>(null);
  const [enhancingVideo, setEnhancingVideo] = useState(false);
  const [enhancingMusic, setEnhancingMusic] = useState(false);
  const [situationDescription, setSituationDescription] = useState('');
  const [draftingPrompt, setDraftingPrompt] = useState(false);

  const withRetry = async <T,>(fn: () => Promise<T>, maxRetries = 3, delay = 2000): Promise<T> => {
    let lastError: any;
    for (let i = 0; i < maxRetries; i++) {
      try {
        return await fn();
      } catch (error: any) {
        lastError = error;
        const isRetryable = error?.message?.includes("503") || 
                           error?.message?.includes("UNAVAILABLE") || 
                           error?.message?.includes("Deadline expired");
        
        if (isRetryable && i < maxRetries - 1) {
          const backoff = delay * Math.pow(2, i);
          toast.info(`Generation taking longer than expected. Retrying... (${i + 1}/${maxRetries})`);
          await new Promise(resolve => setTimeout(resolve, backoff));
          continue;
        }
        throw error;
      }
    }
    throw lastError;
  };

  const draftPromptWithSearch = async () => {
    if (!situationDescription) return;
    setDraftingPrompt(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await withRetry(() => ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `You are an expert social media strategist for ${selectedBrand?.name}. 
        The user wants to create content based on this situation: "${situationDescription}".
        Use Google Search to find recent news, trends, or relevant context. 
        Then, draft a highly detailed prompt that will be fed into an AI to generate the final ${type === 'post' ? 'social media post' : 'ad copy'}.
        Include the relevant facts/trends you found in the prompt so the content generator can use them.
        Output ONLY the drafted prompt text.`,
        config: {
          tools: [{ googleSearch: {} }]
        }
      }));
      
      if (response.text) {
        setPrompt(response.text.trim());
        toast.success("Prompt drafted with search context!");
      }
    } catch (error) {
      console.error("Drafting Error:", error);
      toast.error("Failed to draft prompt");
    } finally {
      setDraftingPrompt(false);
    }
  };

  const generateText = async () => {
    if (!selectedBrand || !prompt) return;
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    setGenerating(true);
    try {
      const model = useThinking ? "gemini-3.1-pro-preview" : "gemini-3-flash-preview";
      let systemInstruction = `You are a professional social media manager and copywriter for ${selectedBrand.name}. 
      Brand Description: ${selectedBrand.description}
      Tone of Voice: ${selectedBrand.toneOfVoice}
      Target Audience: ${selectedBrand.targetAudience}
      
      Generate a ${type} for ${platform} based on the following prompt: ${prompt}.
      Return the result in JSON format.
      For posts: { 
        "content": "The actual social media post text.", 
        "imagePrompt": "A highly detailed visual description for an AI image generator (like Midjourney) to create a matching image. Describe the scene, lighting, subject, and style. DO NOT include instructions about writing text. DO NOT write a social media post here." 
      }
      For ads: { 
        "headline": "...", 
        "body": "...", 
        "callToAction": "...", 
        "imagePrompt": "A highly detailed visual description for an AI image generator (like Midjourney) to create a matching image. Describe the scene, lighting, subject, and style. DO NOT include instructions about writing text. DO NOT write an ad here." 
      }`;

      if (productImage) {
        systemInstruction += `\n\nAn image has been provided. Ensure the copy references or complements the visual elements of the product image.`;
      }

      const config: any = {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: type === 'post' ? {
          type: Type.OBJECT,
          properties: {
            content: { type: Type.STRING, description: "The actual social media post text." },
            imagePrompt: { type: Type.STRING, description: "A highly detailed visual description for an AI image generator." }
          },
          required: ["content"]
        } : {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING, description: "Ad headline" },
            body: { type: Type.STRING, description: "Ad body text" },
            callToAction: { type: Type.STRING, description: "Call to action text" },
            imagePrompt: { type: Type.STRING, description: "A highly detailed visual description for an AI image generator." }
          },
          required: ["headline", "body", "callToAction"]
        }
      };

      if (useThinking) {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.HIGH };
      }

      if (useSearch) {
        config.tools = [{ googleSearch: {} }];
      }

      const parts: any[] = [{ text: "Generate the content now." }];
      if (productImage) {
        parts.unshift({
          inlineData: {
            data: productImage.split(',')[1],
            mimeType: productImage.split(';')[0].split(':')[1]
          }
        });
      }

      const response = await withRetry(() => ai.models.generateContent({
        model,
        contents: { parts },
        config,
      }));

      let jsonStr = response.text || '{}';
      const match = jsonStr.match(/\{[\s\S]*\}/);
      if (match) {
        jsonStr = match[0];
      }
      const data = JSON.parse(jsonStr);
      
      setResult(data);
      if (data.imagePrompt) {
        setImagePrompt(data.imagePrompt);
      }
      toast.success("Content generated!");
    } catch (error) {
      console.error("Generation Error:", error);
      toast.error("Failed to generate content");
    } finally {
      setGenerating(false);
    }
  };

  const enhancePrompt = async (target: 'topic' | 'image' | 'video' | 'music') => {
    const currentPrompt = target === 'topic' ? prompt : target === 'image' ? imagePrompt : target === 'video' ? videoPrompt : musicPrompt;
    if (!currentPrompt) {
      toast.error("Please enter a basic prompt first!");
      return;
    }

    const setEnhancing = target === 'topic' ? setEnhancingTopic : target === 'image' ? setEnhancingImage : target === 'video' ? setEnhancingVideo : setEnhancingMusic;
    setEnhancing(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const model = "gemini-3-flash-preview";
      
      let systemInstruction = "";
      if (target === 'topic') {
        systemInstruction = `You are a professional social media strategist for ${selectedBrand?.name}. 
        Take the user's basic topic and expand it into a detailed, engaging content prompt. 
        Focus on brand voice: ${selectedBrand?.toneOfVoice}, target audience: ${selectedBrand?.targetAudience}.
        Keep the output concise but highly descriptive. Output ONLY the enhanced prompt text.`;
      } else if (target === 'image') {
        systemInstruction = `You are an expert AI image prompt engineer. 
        Take the user's basic image idea and expand it into a high-quality, detailed prompt for an image generator like Imagen or Midjourney.
        Include details about lighting, composition, style (matching ${selectedBrand?.name}'s aesthetic), and mood.
        Output ONLY the enhanced prompt text.`;
      } else if (target === 'video') {
        systemInstruction = `You are an expert AI video prompt engineer. 
        Take the user's basic video idea and expand it into a high-quality, detailed prompt for a video generator like Veo.
        Include details about camera movement, lighting, subject motion, and mood (matching ${selectedBrand?.name}'s aesthetic).
        Output ONLY the enhanced prompt text.`;
      } else {
        systemInstruction = `You are an expert AI music prompt engineer. 
        Take the user's basic music idea and expand it into a detailed prompt for a music generator like Lyria.
        Include details about genre, instruments, tempo, and mood (matching ${selectedBrand?.name}'s tone of voice: ${selectedBrand?.toneOfVoice}).
        Output ONLY the enhanced prompt text.`;
      }

      const parts: any[] = [{ text: `Enhance this prompt: ${currentPrompt}` }];
      
      if (productImage) {
        parts.unshift({
          inlineData: {
            data: productImage.split(',')[1],
            mimeType: productImage.split(';')[0].split(':')[1]
          }
        });
      }

      if (target === 'image' && prompt) {
        parts.push({ text: `Context from the content topic: ${prompt}` });
      } else if (target === 'topic' && imagePrompt) {
        parts.push({ text: `Context from the visual prompt: ${imagePrompt}` });
      } else if (target === 'music' && (prompt || videoPrompt)) {
        parts.push({ text: `Context from the content topic or video: ${prompt || videoPrompt}` });
      }

      const response = await withRetry(() => ai.models.generateContent({
        model,
        contents: { parts },
        config: { systemInstruction }
      }));

      const enhanced = response.text?.trim() || currentPrompt;
      if (target === 'topic') {
        setPrompt(enhanced);
      } else if (target === 'image') {
        setImagePrompt(enhanced);
      } else if (target === 'video') {
        setVideoPrompt(enhanced);
      } else {
        setMusicPrompt(enhanced);
      }
      toast.success("Prompt enhanced!");
    } catch (error) {
      console.error("Enhancement Error:", error);
      toast.error("Failed to enhance prompt");
    } finally {
      setEnhancing(false);
    }
  };

  const handleProductImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProductImage(reader.result as string);
        if (!imagePrompt) {
          setImagePrompt("Place this product in a professional lifestyle setting.");
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const generateImage = async () => {
    if (!imagePrompt) return;

    const useapiToken = (import.meta as any).env.VITE_USEAPI_TOKEN;
    if (!useapiToken) {
      toast.error("VITE_USEAPI_TOKEN is not configured in the environment.");
      return;
    }

    setGeneratingImage(true);
    setCompositedImageUrl(null);
    try {
      let fullImagePrompt = `Professional ${type} image for ${selectedBrand?.name || 'a brand'}. Style: ${selectedBrand?.toneOfVoice || 'modern'}. Target: ${selectedBrand?.targetAudience || 'general'}. Prompt: ${imagePrompt}`;
      
      if (prompt) {
        fullImagePrompt += `. Context from the content topic: ${prompt}`;
      }

      let referenceId = undefined;
      if (productImage) {
        const base64Data = productImage.split(',')[1];
        const mimeType = productImage.split(';')[0].split(':')[1] || 'image/png';
        const byteCharacters = atob(base64Data);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        
        const assetResponse = await fetch('https://api.useapi.net/v1/google-flow/assets', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${useapiToken}`,
            'Content-Type': mimeType
          },
          body: byteArray
        });
        
        if (!assetResponse.ok) {
          throw new Error(`Failed to upload asset: ${assetResponse.statusText}`);
        }
        
        const assetData = await assetResponse.json();
        referenceId = assetData.mediaGenerationId?.mediaGenerationId;
      }

      const payload: any = {
        prompt: fullImagePrompt,
        model: "imagen-4",
        aspectRatio: aspectRatio,
        count: 1
      };

      if (referenceId) {
        payload.reference_1 = referenceId;
      }

      const response = await fetch('https://api.useapi.net/v1/google-flow/images', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${useapiToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`Failed to generate image: ${response.statusText}`);
      }

      const data = await response.json();
      const imageUrl = data.media?.[0]?.image?.generatedImage?.fifeUrl;
      const mediaId = data.media?.[0]?.image?.generatedImage?.mediaGenerationId;
      
      if (!imageUrl) {
        throw new Error("No image URL returned from API");
      }

      setGeneratedImageUrl(imageUrl);
      setGeneratedImageMediaId(mediaId || null);
      compositeImage(imageUrl, logoCorner, showLogoOnImage);
      toast.success("Image generated!");
    } catch (error) {
      console.error("Image Generation Error:", error);
      toast.error("Failed to generate image");
    } finally {
      setGeneratingImage(false);
    }
  };

  const analyzeImage = async () => {
    if (!productImage) return;
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    setAnalyzingImage(true);
    try {
      const response = await withRetry(() => ai.models.generateContent({
        model: 'gemini-3.1-pro-preview',
        contents: {
          parts: [
            {
              inlineData: {
                data: productImage.split(',')[1],
                mimeType: productImage.split(';')[0].split(':')[1]
              }
            },
            { text: "Analyze this image in the context of brand marketing. What are the key visual elements, mood, and potential target audience? How does it align with professional marketing standards?" }
          ]
        }
      }));
      setAnalysisResult(response.text || "No analysis generated.");
      toast.success("Image analyzed!");
    } catch (error) {
      console.error("Analysis Error:", error);
      toast.error("Failed to analyze image");
    } finally {
      setAnalyzingImage(false);
    }
  };

  const generateMusic = async () => {
    if (!musicPrompt) return;
    
    if (typeof window !== 'undefined' && (window as any).aistudio) {
      const hasKey = await (window as any).aistudio.hasSelectedApiKey();
      if (!hasKey) {
        toast.info("Please select a paid API key for music generation.", {
          action: {
            label: "Select Key",
            onClick: () => (window as any).aistudio.openSelectKey()
          }
        });
        return;
      }
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    setGeneratingMusic(true);
    try {
      const parts: any[] = [{ text: musicPrompt }];
      
      if (compositedImageUrl || generatedImageUrl || productImage) {
        const img = compositedImageUrl || generatedImageUrl || productImage;
        if (img) {
          parts.push({
            inlineData: {
              data: img.split(',')[1],
              mimeType: img.split(';')[0].split(':')[1] || 'image/png'
            }
          });
        }
      }

      const response = await ai.models.generateContentStream({
        model: musicType === 'clip' ? "lyria-3-clip-preview" : "lyria-3-pro-preview",
        contents: { parts },
      });

      let audioBase64 = "";
      let mimeType = "audio/wav";

      for await (const chunk of response) {
        const parts = chunk.candidates?.[0]?.content?.parts;
        if (!parts) continue;
        for (const part of parts) {
          if (part.inlineData?.data) {
            if (!audioBase64 && part.inlineData.mimeType) {
              mimeType = part.inlineData.mimeType;
            }
            audioBase64 += part.inlineData.data;
          }
        }
      }

      if (audioBase64) {
        const binary = atob(audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: mimeType });
        setGeneratedMusicUrl(URL.createObjectURL(blob));
        toast.success("Music generated!");
      }
    } catch (error) {
      console.error("Music Generation Error:", error);
      toast.error("Failed to generate music");
    } finally {
      setGeneratingMusic(false);
    }
  };

  const compositeImage = (baseImage: string, corner: string, show: boolean) => {
    if (!baseImage) return;
    if (!show || !selectedBrand?.logoUrl) {
      setCompositedImageUrl(baseImage);
      return;
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    const logo = new Image();

    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx?.drawImage(img, 0, 0);

      logo.onload = () => {
        const logoSize = Math.min(canvas.width, canvas.height) * 0.15;
        const padding = logoSize * 0.2;
        let x = padding;
        let y = padding;

        if (corner === 'top-right') x = canvas.width - logoSize - padding;
        if (corner === 'bottom-left') y = canvas.height - logoSize - padding;
        if (corner === 'bottom-right') {
          x = canvas.width - logoSize - padding;
          y = canvas.height - logoSize - padding;
        }

        ctx?.drawImage(logo, x, y, logoSize, logoSize);
        setCompositedImageUrl(canvas.toDataURL('image/png'));
      };
      logo.src = selectedBrand.logoUrl!;
    };
    img.src = baseImage;
  };

  useEffect(() => {
    if (generatedImageUrl) {
      compositeImage(generatedImageUrl, logoCorner, showLogoOnImage);
    }
  }, [logoCorner, showLogoOnImage, selectedBrand?.logoUrl]);

  const handleEndFrameUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setEndFrameImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const generateVideo = async () => {
    const sourceImage = compositedImageUrl || generatedImageUrl;
    if (!sourceImage) {
      toast.error("Please generate or provide a first frame image first.");
      return;
    }
    
    const useapiToken = (import.meta as any).env.VITE_USEAPI_TOKEN;
    if (!useapiToken) {
      toast.error("VITE_USEAPI_TOKEN is not configured in the environment.");
      return;
    }

    setGeneratingVideo(true);
    try {
      const uploadAsset = async (source: string) => {
        let byteArray: Uint8Array;
        let mimeType = 'image/jpeg';
        
        if (source.startsWith('data:')) {
          const base64Data = source.split(',')[1];
          mimeType = source.split(';')[0].split(':')[1] || 'image/png';
          const byteCharacters = atob(base64Data);
          const byteNumbers = new Array(byteCharacters.length);
          for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
          }
          byteArray = new Uint8Array(byteNumbers);
        } else {
          const res = await fetch(source);
          const arrayBuffer = await res.arrayBuffer();
          byteArray = new Uint8Array(arrayBuffer);
          mimeType = res.headers.get('content-type') || 'image/jpeg';
        }
        
        const assetResponse = await fetch('https://api.useapi.net/v1/google-flow/assets', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${useapiToken}`,
            'Content-Type': mimeType
          },
          body: byteArray
        });
        
        if (!assetResponse.ok) {
          throw new Error(`Failed to upload asset: ${assetResponse.statusText}`);
        }
        
        const assetData = await assetResponse.json();
        return assetData.mediaGenerationId?.mediaGenerationId;
      };

      let startImageId = undefined;
      
      if (compositedImageUrl) {
         startImageId = await uploadAsset(compositedImageUrl);
      } else if (generatedImageMediaId) {
         startImageId = generatedImageMediaId;
      } else {
         startImageId = await uploadAsset(generatedImageUrl);
      }

      let endImageId = undefined;
      if (endFrameImage) {
        endImageId = await uploadAsset(endFrameImage);
      }

      const payload: any = {
        prompt: videoPrompt || `Animate this ${selectedBrand?.name || 'brand'} image with subtle professional motion.`,
        model: "veo-3.1-fast",
        aspectRatio: platform === 'instagram' ? 'portrait' : 'landscape',
        count: 1,
        startImage: startImageId
      };

      if (endImageId) {
        payload.endImage = endImageId;
      }

      const response = await fetch('https://api.useapi.net/v1/google-flow/videos', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${useapiToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`Failed to generate video: ${response.statusText}`);
      }

      const data = await response.json();
      
      // The endpoint automatically polls for completion and returns the final result.
      const videoUrl = data.media?.[0]?.videoUrl;
      
      if (!videoUrl) {
        throw new Error("No video URL returned from API");
      }

      setGeneratedVideoUrl(videoUrl);
      toast.success("Video generated!");
    } catch (error) {
      console.error("Video Generation Error:", error);
      toast.error("Failed to generate video");
    } finally {
      setGeneratingVideo(false);
    }
  };

  const saveToLibrary = async () => {
    if (!user || !selectedBrand || !result) return;
    try {
      await addDoc(collection(db, type === 'post' ? 'posts' : 'ads'), {
        brandId: selectedBrand.id,
        authorId: user.uid,
        createdAt: Timestamp.now(),
        platform,
        status: 'draft',
        imageUrl: compositedImageUrl || generatedImageUrl,
        videoUrl: generatedVideoUrl,
        ...result
      });
      toast.success("Saved to library!");
    } catch (error) {
      console.error("Save Error:", error);
      toast.error("Failed to save to library");
    }
  };

  if (!selectedBrand) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-zinc-900 flex items-center justify-center">
          <PlusCircle className="w-8 h-8 text-zinc-400" />
        </div>
        <h2 className="text-xl font-semibold">No Brand Selected</h2>
        <p className="text-zinc-300 max-w-xs">Create or select a brand from the sidebar to start generating content.</p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[1200px]">
      <Rnd
        default={{
          x: 0,
          y: 0,
          width: 500,
          height: 'auto',
        }}
        className="z-10"
        bounds="parent"
      >
        <Card className="bg-zinc-900 border-zinc-800">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-zinc-100">
              <Sparkles className="w-5 h-5 text-indigo-400" />
              Content Generator
            </CardTitle>
            <CardDescription className="text-zinc-300">Generate copy for your brand assets.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-4">
              <div className="flex-1 space-y-2">
                <label className="text-xs font-bold uppercase text-zinc-200 tracking-wider">Type</label>
                <Tabs value={type} onValueChange={(v: any) => setType(v)} className="w-full">
                  <TabsList className="grid w-full grid-cols-2 bg-zinc-950 border border-zinc-800">
                    <TabsTrigger value="post" className="data-[state=active]:bg-zinc-800 data-[state=active]:text-white text-zinc-300 font-medium">Post</TabsTrigger>
                    <TabsTrigger value="ad" className="data-[state=active]:bg-zinc-800 data-[state=active]:text-white text-zinc-300 font-medium">Ad</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
              <div className="flex-1 space-y-2">
                <label className="text-xs font-bold uppercase text-zinc-200 tracking-wider">Platform</label>
                <Select value={platform} onValueChange={setPlatform}>
                  <SelectTrigger className="bg-zinc-950 border-zinc-800 text-zinc-100 font-medium">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-950 border-zinc-800 text-zinc-100">
                    <SelectItem value="instagram">Instagram</SelectItem>
                    <SelectItem value="linkedin">LinkedIn</SelectItem>
                    <SelectItem value="facebook">Facebook</SelectItem>
                    <SelectItem value="twitter">X / Twitter</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex gap-4 items-center pt-2">
              <Button 
                variant="outline" 
                size="sm" 
                className={`h-8 text-[10px] border-zinc-800 ${useSearch ? 'bg-indigo-900/30 text-indigo-400 border-indigo-500/50' : 'bg-zinc-950 text-zinc-400'}`}
                onClick={() => setUseSearch(!useSearch)}
              >
                <Globe className="w-3 h-3 mr-1" />
                Google Search
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                className={`h-8 text-[10px] border-zinc-800 ${useThinking ? 'bg-purple-900/30 text-purple-400 border-purple-500/50' : 'bg-zinc-950 text-zinc-400'}`}
                onClick={() => setUseThinking(!useThinking)}
              >
                <Sparkles className="w-3 h-3 mr-1" />
                High Thinking
              </Button>
            </div>

            <div className="space-y-4">
              <div className="space-y-2 p-3 bg-zinc-950/50 rounded-lg border border-zinc-800/50">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold uppercase text-zinc-200 tracking-wider">1. Situation & Context</label>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    className="h-6 text-[10px] text-blue-400 hover:text-blue-300 hover:bg-blue-950/50" 
                    onClick={draftPromptWithSearch} 
                    disabled={draftingPrompt || !situationDescription}
                  >
                    {draftingPrompt ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Globe className="w-3 h-3 mr-1" />}
                    Research & Draft Prompt
                  </Button>
                </div>
                <Textarea 
                  value={situationDescription} 
                  onChange={e => setSituationDescription(e.target.value)} 
                  placeholder="Describe the situation, event, or topic (e.g., 'We are launching a new eco-friendly running shoe next week. Find recent trends in sustainable footwear.')"
                  className="bg-zinc-950 border-zinc-800 text-sm text-zinc-100 min-h-[80px]"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold uppercase text-zinc-200 tracking-wider">2. Content Prompt</label>
                  <div className="flex items-center gap-2">
                    {productImage && (
                      <Badge variant="outline" className="text-[9px] h-5 bg-emerald-950/30 text-emerald-400 border-emerald-500/30">
                        <ImageIcon className="w-3 h-3 mr-1" /> Linked to Image
                      </Badge>
                    )}
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-6 text-[10px] text-indigo-400 hover:text-indigo-300 hover:bg-indigo-950/50"
                      onClick={() => enhancePrompt('topic')}
                      disabled={enhancingTopic || !prompt}
                    >
                      {enhancingTopic ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Sparkles className="w-3 h-3 mr-1" />}
                      Enhance with Gemini
                    </Button>
                  </div>
                </div>
                <Textarea 
                  value={prompt}
                  onChange={e => setPrompt(e.target.value)}
                  placeholder="The final prompt to generate the content..."
                  className="bg-zinc-950 border-zinc-800 min-h-[120px] text-zinc-100 placeholder:text-zinc-400"
                />
              </div>
            </div>
          </CardContent>
          <CardFooter>
            <Button 
              onClick={generateText} 
              disabled={generating || !prompt} 
              className="w-full bg-indigo-600 hover:bg-indigo-700"
            >
              {generating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
              Generate Copy
            </Button>
          </CardFooter>
        </Card>
      </Rnd>

      {result && (
        <Rnd
          default={{
            x: 550,
            y: 0,
            width: 500,
            height: 'auto',
          }}
          className="z-10"
          bounds="parent"
        >
          <Card className="bg-zinc-900 border-zinc-800 border-l-4 border-l-indigo-500">
            <CardHeader>
              <CardTitle className="text-sm font-bold uppercase text-zinc-300 tracking-wider">Generated Copy</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {type === 'post' ? (
                <p className="text-lg whitespace-pre-wrap text-zinc-200">{result.content}</p>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-indigo-400">Headline</label>
                    <p className="text-xl font-bold text-zinc-100">{result.headline}</p>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-indigo-400">Body</label>
                    <p className="text-zinc-300">{result.body}</p>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-indigo-400">CTA</label>
                    <Badge variant="secondary" className="mt-1">{result.callToAction}</Badge>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </Rnd>
      )}
    </div>
  );
        <Card className="bg-zinc-900 border-zinc-800">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-zinc-100">
              <ImageIcon className="w-5 h-5 text-emerald-400" />
              Visual Generator
            </CardTitle>
            <CardDescription className="text-zinc-300">Create images and videos for your content.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase text-zinc-200 tracking-wider">Product Image (Optional)</label>
              <div className="flex items-center gap-4">
                {productImage ? (
                  <div className="flex items-center gap-4 w-full">
                    <div className="relative group w-16 h-16">
                      <img src={productImage} alt="Product" className="w-full h-full rounded-lg object-cover border border-zinc-800" />
                      <button 
                        onClick={() => {
                          setProductImage(null);
                          setAnalysisResult(null);
                        }}
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="h-8 text-[10px] bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white"
                      onClick={analyzeImage}
                      disabled={analyzingImage}
                    >
                      {analyzingImage ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Edit3 className="w-3 h-3 mr-1" />}
                      Analyze with Gemini
                    </Button>
                  </div>
                ) : (
                  <div className="flex-1">
                    <Input 
                      type="file" 
                      accept="image/*" 
                      onChange={handleProductImageUpload}
                      className="bg-zinc-950 border-zinc-800 text-xs text-zinc-100 file:bg-zinc-800 file:text-zinc-100 file:border-0 file:rounded-md file:px-2 file:py-1 file:mr-2 hover:file:bg-zinc-700 cursor-pointer"
                    />
                  </div>
                )}
              </div>
              {analysisResult && (
                <div className="p-3 bg-zinc-950 rounded-lg border border-zinc-800 text-[10px] text-zinc-300 leading-relaxed">
                  <p className="font-bold text-zinc-200 mb-1 uppercase tracking-widest">Image Analysis</p>
                  {analysisResult}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase text-zinc-200 tracking-wider">Aspect Ratio</label>
                <Select value={aspectRatio} onValueChange={setAspectRatio}>
                  <SelectTrigger className="h-8 bg-zinc-950 border-zinc-800 text-xs text-zinc-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-950 border-zinc-800 text-zinc-100">
                    <SelectItem value="1:1">1:1 Square</SelectItem>
                    <SelectItem value="2:3">2:3 Portrait</SelectItem>
                    <SelectItem value="3:2">3:2 Landscape</SelectItem>
                    <SelectItem value="3:4">3:4 Portrait</SelectItem>
                    <SelectItem value="4:3">4:3 Landscape</SelectItem>
                    <SelectItem value="9:16">9:16 Story</SelectItem>
                    <SelectItem value="16:9">16:9 Cinema</SelectItem>
                    <SelectItem value="21:9">21:9 Ultrawide</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase text-zinc-200 tracking-wider">Image Size</label>
                <Select value={imageSize} onValueChange={(v: any) => setImageSize(v)}>
                  <SelectTrigger className="h-8 bg-zinc-950 border-zinc-800 text-xs text-zinc-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-950 border-zinc-800 text-zinc-100">
                    <SelectItem value="1K">1K (Standard)</SelectItem>
                    <SelectItem value="2K">2K (High)</SelectItem>
                    <SelectItem value="4K">4K (Ultra)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold uppercase text-zinc-200 tracking-wider">Image Prompt</label>
                <div className="flex items-center gap-2">
                  {prompt && (
                    <Badge variant="outline" className="text-[9px] h-5 bg-indigo-950/30 text-indigo-400 border-indigo-500/30">
                      <MessageSquare className="w-3 h-3 mr-1" /> Linked to Topic
                    </Badge>
                  )}
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-6 text-[10px] text-emerald-400 hover:text-emerald-300 hover:bg-emerald-950/50"
                    onClick={() => enhancePrompt('image')}
                    disabled={enhancingImage || !imagePrompt}
                  >
                    {enhancingImage ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Sparkles className="w-3 h-3 mr-1" />}
                    Enhance with Gemini
                  </Button>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Textarea 
                  value={imagePrompt}
                  onChange={e => setImagePrompt(e.target.value)}
                  placeholder="Describe the visual..."
                  className="bg-zinc-950 border-zinc-800 min-h-[240px] text-zinc-100 placeholder:text-zinc-400"
                />
                <Button 
                  onClick={generateImage} 
                  disabled={generatingImage || !imagePrompt}
                  variant="secondary"
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {generatingImage ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                  Generate Image
                </Button>
              </div>
            </div>

            {generatedImageUrl && selectedBrand.logoUrl && (
              <div className="grid grid-cols-2 gap-4 p-3 bg-zinc-950 rounded-lg border border-zinc-800">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase text-zinc-300 tracking-wider">Logo Placement</label>
                  <Select value={logoCorner} onValueChange={(v: any) => setLogoCorner(v)}>
                    <SelectTrigger className="h-8 bg-zinc-900 border-zinc-800 text-xs text-zinc-100">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-950 border-zinc-800 text-zinc-100">
                      <SelectItem value="top-left">Top Left</SelectItem>
                      <SelectItem value="top-right">Top Right</SelectItem>
                      <SelectItem value="bottom-left">Bottom Left</SelectItem>
                      <SelectItem value="bottom-right">Bottom Right</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase text-zinc-300 tracking-wider">Overlay Logo</label>
                  <div className="flex items-center h-8">
                    <Button 
                      size="sm" 
                      variant={showLogoOnImage ? "default" : "outline"} 
                      onClick={() => setShowLogoOnImage(!showLogoOnImage)}
                      className={`w-full h-8 text-xs ${showLogoOnImage ? 'bg-indigo-600 hover:bg-indigo-700 text-white' : 'border-zinc-800 text-zinc-300 hover:text-zinc-100'}`}
                    >
                      {showLogoOnImage ? "Enabled" : "Disabled"}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            <div className="aspect-square rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center overflow-hidden relative group">
              {compositedImageUrl || generatedImageUrl ? (
                <>
                  <img src={compositedImageUrl || generatedImageUrl || ''} alt="Generated" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4">
                    <Button size="sm" variant="outline" className="border-zinc-700 text-zinc-100 hover:bg-zinc-800" onClick={() => { setGeneratedImageUrl(null); setCompositedImageUrl(null); }}>
                      <Trash2 className="w-4 h-4 mr-2" /> Clear
                    </Button>
                  </div>
                </>
              ) : (
                <div className="text-center p-8">
                  <ImageIcon className="w-12 h-12 text-zinc-600 mx-auto mb-4" />
                  <p className="text-zinc-300 text-sm">No image generated yet.</p>
                </div>
              )}
            </div>

            {(compositedImageUrl || generatedImageUrl) && (
              <div className="space-y-4 pt-4 border-t border-zinc-800">
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold uppercase text-zinc-200 tracking-wider">Video Prompt</label>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-6 text-[10px] text-blue-400 hover:text-blue-300 hover:bg-blue-950/50"
                      onClick={() => enhancePrompt('video')}
                      disabled={enhancingVideo || !videoPrompt}
                    >
                      {enhancingVideo ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Sparkles className="w-3 h-3 mr-1" />}
                      Enhance with Gemini
                    </Button>
                  </div>
                  <Textarea 
                    value={videoPrompt}
                    onChange={e => setVideoPrompt(e.target.value)}
                    placeholder="Describe the motion..."
                    className="bg-zinc-950 border-zinc-800 min-h-[60px] text-zinc-100 placeholder:text-zinc-400 text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-zinc-200 tracking-wider">End Frame (Optional)</label>
                  <div className="flex items-center gap-4">
                    {endFrameImage ? (
                      <div className="flex items-center gap-4 w-full">
                        <div className="relative group w-16 h-16">
                          <img src={endFrameImage} alt="End Frame" className="w-full h-full rounded-lg object-cover border border-zinc-800" />
                          <button 
                            onClick={() => setEndFrameImage(null)}
                            className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1">
                        <Input 
                          type="file" 
                          accept="image/*" 
                          onChange={handleEndFrameUpload}
                          className="bg-zinc-950 border-zinc-800 text-xs text-zinc-100 file:bg-zinc-800 file:text-zinc-100 file:border-0 file:rounded-md file:px-2 file:py-1 file:mr-2 hover:file:bg-zinc-700 cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                </div>

                <Button size="sm" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white" onClick={generateVideo} disabled={generatingVideo}>
                  {generatingVideo ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Video className="w-4 h-4 mr-2" />}
                  Animate Image
                </Button>
              </div>
            )}

            {generatedVideoUrl && (
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase text-zinc-200 tracking-wider">Generated Animation</label>
                <div className="aspect-video rounded-xl bg-zinc-950 border border-zinc-800 overflow-hidden">
                  <video src={generatedVideoUrl} controls className="w-full h-full object-cover" />
                </div>
              </div>
            )}
          </CardContent>
          <CardFooter className="flex gap-2">
            <Button 
              onClick={saveToLibrary} 
              disabled={!result} 
              className="flex-1 bg-zinc-100 text-black hover:bg-white"
            >
              <CheckCircle2 className="mr-2 h-4 w-4" />
              Save to Library
            </Button>
          </CardFooter>
        </Card>

        {/* Music Generator Card */}
        <Card className="bg-zinc-900 border-zinc-800">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-zinc-100">
              <Music className="w-5 h-5 text-pink-400" />
              Music Generator
            </CardTitle>
            <CardDescription className="text-zinc-300">Generate background music for your brand.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase text-zinc-200 tracking-wider">Music Type</label>
              <Tabs value={musicType} onValueChange={(v: any) => setMusicType(v)} className="w-full">
                <TabsList className="grid w-full grid-cols-2 bg-zinc-950 border border-zinc-800">
                  <TabsTrigger value="clip" className="data-[state=active]:bg-zinc-800 data-[state=active]:text-white text-zinc-300 font-medium text-xs">Clip (30s)</TabsTrigger>
                  <TabsTrigger value="pro" className="data-[state=active]:bg-zinc-800 data-[state=active]:text-white text-zinc-300 font-medium text-xs">Full Track</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold uppercase text-zinc-200 tracking-wider">Style Prompt</label>
                <div className="flex items-center gap-2">
                  {(prompt || videoPrompt) && (
                    <Badge variant="outline" className="text-[9px] h-5 bg-pink-950/30 text-pink-400 border-pink-500/30">
                      <MessageSquare className="w-3 h-3 mr-1" /> Linked to Context
                    </Badge>
                  )}
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-6 text-[10px] text-pink-400 hover:text-pink-300 hover:bg-pink-950/50"
                    onClick={() => enhancePrompt('music')}
                    disabled={enhancingMusic || !musicPrompt}
                  >
                    {enhancingMusic ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Sparkles className="w-3 h-3 mr-1" />}
                    Enhance with Gemini
                  </Button>
                </div>
              </div>
              <Textarea 
                value={musicPrompt}
                onChange={e => setMusicPrompt(e.target.value)}
                placeholder="e.g. Upbeat corporate tech background music with a modern feel..."
                className="bg-zinc-950 border-zinc-800 min-h-[80px] text-zinc-100 placeholder:text-zinc-400 text-sm"
              />
            </div>
            {generatedMusicUrl && (
              <div className="p-4 bg-zinc-950 rounded-lg border border-zinc-800">
                <audio src={generatedMusicUrl} controls className="w-full h-8" />
              </div>
            )}
          </CardContent>
          <CardFooter>
            <Button 
              onClick={generateMusic} 
              disabled={generatingMusic || !musicPrompt} 
              className="w-full bg-pink-600 hover:bg-pink-700"
            >
              {generatingMusic ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Music className="mr-2 h-4 w-4" />}
              Generate Music
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
};

const Library = () => {
  const { user } = useContext(AuthContext);
  const { selectedBrand } = useContext(BrandContext);
  const [items, setItems] = useState<GeneratedContent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !selectedBrand) return;

    const qPosts = query(
      collection(db, 'posts'),
      where('brandId', '==', selectedBrand.id),
      where('authorId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const qAds = query(
      collection(db, 'ads'),
      where('brandId', '==', selectedBrand.id),
      where('authorId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubPosts = onSnapshot(qPosts, (snapshot) => {
      const posts = snapshot.docs.map(doc => ({ id: doc.id, type: 'post', ...doc.data() } as GeneratedContent));
      setItems(prev => {
        const otherType = prev.filter(i => i.type !== 'post');
        return [...posts, ...otherType].sort((a, b) => b.createdAt?.toMillis() - a.createdAt?.toMillis());
      });
      setLoading(false);
    });

    const unsubAds = onSnapshot(qAds, (snapshot) => {
      const ads = snapshot.docs.map(doc => ({ id: doc.id, type: 'ad', ...doc.data() } as GeneratedContent));
      setItems(prev => {
        const otherType = prev.filter(i => i.type !== 'ad');
        return [...ads, ...otherType].sort((a, b) => b.createdAt?.toMillis() - a.createdAt?.toMillis());
      });
      setLoading(false);
    });

    return () => {
      unsubPosts();
      unsubAds();
    };
  }, [user, selectedBrand]);

  const handleDelete = async (id: string, type: string) => {
    try {
      await deleteDoc(doc(db, type === 'post' ? 'posts' : 'ads', id));
      toast.success("Item deleted");
    } catch (error) {
      toast.error("Failed to delete item");
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-[300px] rounded-xl bg-zinc-900" />)}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="text-center py-20">
        <MessageSquare className="w-12 h-12 text-zinc-600 mx-auto mb-4" />
        <p className="text-zinc-300">Your library is empty. Generate some content first!</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {items.map((item) => (
        <Card key={item.id} className="bg-zinc-900 border-zinc-800 overflow-hidden group">
          {item.imageUrl && (
            <div className="aspect-square overflow-hidden relative">
              <img src={item.imageUrl} alt="Asset" className="w-full h-full object-cover" />
              <div className="absolute top-2 right-2 flex gap-2">
                <Badge className={item.type === 'post' ? 'bg-indigo-600' : 'bg-emerald-600'}>
                  {item.type.toUpperCase()}
                </Badge>
              </div>
            </div>
          )}
          <CardHeader className="p-4">
            <div className="flex justify-between items-start">
              <CardTitle className="text-sm font-bold truncate text-zinc-100">
                {item.type === 'post' ? item.content.substring(0, 40) + '...' : item.headline}
              </CardTitle>
              <Badge variant="outline" className="text-[10px] border-zinc-700 text-zinc-300">{item.platform}</Badge>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="text-xs text-zinc-300 line-clamp-3">
              {item.type === 'post' ? item.content : item.body}
            </p>
          </CardContent>
          <CardFooter className="p-4 pt-0 flex justify-between">
            <span className="text-[10px] text-zinc-400">
              {item.createdAt?.toDate().toLocaleDateString()}
            </span>
            <div className="flex gap-2">
              <Button size="icon" variant="ghost" className="h-8 w-8 text-zinc-400 hover:text-red-400" onClick={() => handleDelete(item.id, item.type)}>
                <Trash2 className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="ghost" className="h-8 w-8 text-zinc-400 hover:text-white">
                <Download className="h-4 w-4" />
              </Button>
            </div>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
};

const Dashboard = () => {
  const { user } = useContext(AuthContext);
  const { brands, selectedBrand, setSelectedBrand } = useContext(BrandContext);
  const [activeTab, setActiveTab] = useState('generate');

  return (
    <div className="min-h-screen bg-black text-white flex">
      {/* Sidebar */}
      <aside className="w-72 border-right border-zinc-800 flex flex-col bg-zinc-950">
        <div className="p-6 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center">
            <Sparkles className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">BrandPulse</h1>
        </div>

        <div className="px-4 mb-4">
          <Dialog>
            <DialogTrigger render={<Button variant="outline" className="w-full justify-start border-zinc-800 bg-zinc-900 hover:bg-zinc-800" />}>
              <Plus className="mr-2 h-4 w-4" /> New Brand
            </DialogTrigger>
            <DialogContent className="bg-zinc-950 border-zinc-800 text-white">
              <DialogHeader>
                <DialogTitle>Create Brand Profile</DialogTitle>
                <DialogDescription>Define your brand identity for AI generation.</DialogDescription>
              </DialogHeader>
              <BrandForm />
            </DialogContent>
          </Dialog>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="space-y-1 px-4">
            <label className="text-[10px] font-bold uppercase text-zinc-300 px-2 mb-2 block tracking-widest">Your Brands</label>
            {brands.map((brand) => (
              <button
                key={brand.id}
                onClick={() => setSelectedBrand(brand)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all ${
                  selectedBrand?.id === brand.id 
                    ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20' 
                    : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                }`}
              >
                <div 
                  className="w-2 h-2 rounded-full" 
                  style={{ backgroundColor: brand.primaryColor || '#4f46e5' }} 
                />
                <span className="text-sm font-medium truncate">{brand.name}</span>
                {selectedBrand?.id === brand.id && <ChevronRight className="ml-auto w-4 h-4" />}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 border-t border-zinc-800">
          <div className="flex items-center gap-3 px-3 py-2">
            <img src={user?.photoURL || ''} className="w-8 h-8 rounded-full bg-zinc-800" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate text-zinc-100">{user?.displayName}</p>
              <p className="text-[10px] text-zinc-300 truncate">{user?.email}</p>
            </div>
            <button onClick={() => signOut(auth)} className="text-zinc-300 hover:text-white transition-colors">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-16 border-b border-zinc-800 px-8 flex items-center justify-between bg-black/50 backdrop-blur-xl sticky top-0 z-10">
          <div className="flex items-center gap-8">
            <nav className="flex gap-1">
              <button 
                onClick={() => setActiveTab('generate')}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === 'generate' ? 'bg-zinc-900 text-white' : 'text-zinc-400 hover:text-zinc-200'}`}
              >
                Generator
              </button>
              <button 
                onClick={() => setActiveTab('library')}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === 'library' ? 'bg-zinc-900 text-white' : 'text-zinc-400 hover:text-zinc-200'}`}
              >
                Library
              </button>
            </nav>
          </div>

          {selectedBrand && (
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-[10px] font-bold text-zinc-300 uppercase tracking-widest">Active Brand</p>
                <p className="text-sm font-semibold text-zinc-100">{selectedBrand.name}</p>
              </div>
              <Dialog>
                <DialogTrigger render={<Button size="icon" variant="ghost" className="rounded-full hover:bg-zinc-900" />}>
                  <Settings className="w-4 h-4" />
                </DialogTrigger>
                <DialogContent className="bg-zinc-950 border-zinc-800 text-white">
                  <DialogHeader>
                    <DialogTitle>Brand Settings</DialogTitle>
                  </DialogHeader>
                  <BrandForm brand={selectedBrand} />
                </DialogContent>
              </Dialog>
            </div>
          )}
        </header>

        <div className="flex-1 overflow-y-auto">
          <div className="max-w-6xl mx-auto p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
              >
                {activeTab === 'generate' ? <Generator /> : <Library />}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </main>
      <Toaster position="bottom-right" theme="dark" />
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <BrandProvider>
        <AuthContext.Consumer>
          {({ user, loading }) => {
            if (loading) {
              return (
                <div className="min-h-screen bg-black flex items-center justify-center">
                  <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                </div>
              );
            }
            return user ? <Dashboard /> : <LoginPage />;
          }}
        </AuthContext.Consumer>
      </BrandProvider>
    </AuthProvider>
  );
}
