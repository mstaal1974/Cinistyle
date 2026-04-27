/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Film, 
  Sparkles, 
  Play, 
  Plus, 
  ChevronRight, 
  ChevronLeft, 
  Image as ImageIcon, 
  Loader2, 
  Trash2,
  Download,
  Settings2,
  Clapperboard,
  Upload,
  Type as TypeIcon,
  Wand2,
  Edit3,
  Check,
  X,
  Video
} from 'lucide-react';
import { Scene, StylePreset, Storyboard } from './types';
import { STYLE_PRESETS } from './constants';
import { generateStoryboard, generateSceneImage, extractStyleFromImage, generateFinalVideo, generateSeamlessVideo } from './services/videoService';

export default function App() {
  const [prompt, setPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState<StylePreset>(STYLE_PRESETS[0]);
  const [customStylePrompt, setCustomStylePrompt] = useState('');
  const [customImage, setCustomImage] = useState<string | null>(null);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [storyboard, setStoryboard] = useState<Storyboard | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSceneIndex, setCurrentSceneIndex] = useState(0);
  
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [editDescription, setEditDescription] = useState('');
  const [isRegeneratingScene, setIsRegeneratingScene] = useState<string | null>(null);

  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState('');
  const [finalVideoUrl, setFinalVideoUrl] = useState<string | null>(null);
  const [hasApiKey, setHasApiKey] = useState<boolean>(false);
  const [useSeamless, setUseSeamless] = useState(false);

  // Check for API key on mount
  useEffect(() => {
    const checkApiKey = async () => {
      if ((window as any).aistudio?.hasSelectedApiKey) {
        const hasKey = await (window as any).aistudio.hasSelectedApiKey();
        setHasApiKey(hasKey);
      }
    };
    checkApiKey();
  }, []);

  const handleSelectKey = async () => {
    if ((window as any).aistudio?.openSelectKey) {
      await (window as any).aistudio.openSelectKey();
      setHasApiKey(true);
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCustomImage(reader.result as string);
        analyzeImageStyle(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const analyzeImageStyle = async (base64: string) => {
    setIsAnalyzingImage(true);
    try {
      const styleDesc = await extractStyleFromImage(base64);
      const customStyle: StylePreset = {
        id: 'custom-image',
        name: 'Image Reference',
        description: 'Style extracted from your uploaded image.',
        promptSuffix: styleDesc,
        referenceImage: base64,
        colors: ['#ffffff', '#000000'],
        isCustom: true
      };
      setSelectedStyle(customStyle);
      setCustomStylePrompt(styleDesc);
    } catch (error) {
      console.error("Failed to analyze image", error);
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  const applyCustomTextStyle = () => {
    if (!customStylePrompt.trim()) return;
    const customStyle: StylePreset = {
      id: 'custom-text',
      name: 'Custom Style',
      description: 'Your custom defined style.',
      promptSuffix: customStylePrompt,
      colors: ['#ffffff', '#000000'],
      isCustom: true
    };
    setSelectedStyle(customStyle);
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    
    setIsGenerating(true);
    setFinalVideoUrl(null);
    try {
      const scenesData = await generateStoryboard(prompt, selectedStyle);
      
      const newStoryboard: Storyboard = {
        id: Math.random().toString(36).substr(2, 9),
        title: prompt.length > 30 ? prompt.substring(0, 30) + '...' : prompt,
        styleId: selectedStyle.id,
        scenes: scenesData.map((s, i) => ({
          id: `scene-${i}`,
          timestamp: s.timestamp || `0:0${i * 5}`,
          description: s.description || '',
          imagePrompt: s.imagePrompt || '',
          status: 'pending'
        })),
        createdAt: Date.now()
      };
      
      setStoryboard(newStoryboard);
      
      // Start generating images for each scene sequentially
      for (let i = 0; i < newStoryboard.scenes.length; i++) {
        setStoryboard(prev => {
          if (!prev) return null;
          const updatedScenes = [...prev.scenes];
          updatedScenes[i].status = 'generating';
          return { ...prev, scenes: updatedScenes };
        });

        try {
          const imageUrl = await generateSceneImage(newStoryboard.scenes[i].imagePrompt);
          setStoryboard(prev => {
            if (!prev) return null;
            const updatedScenes = [...prev.scenes];
            updatedScenes[i].imageUrl = imageUrl;
            updatedScenes[i].status = 'completed';
            return { ...prev, scenes: updatedScenes };
          });
        } catch (error) {
          console.error(`Failed to generate image for scene ${i}`, error);
          setStoryboard(prev => {
            if (!prev) return null;
            const updatedScenes = [...prev.scenes];
            updatedScenes[i].status = 'error';
            return { ...prev, scenes: updatedScenes };
          });
        }
      }
    } catch (error) {
      console.error("Generation failed", error);
    } finally {
      setIsGenerating(false);
    }
  };

  const startEditingScene = (scene: Scene) => {
    setEditingSceneId(scene.id);
    setEditDescription(scene.description);
  };

  const saveSceneEdit = async (sceneId: string) => {
    if (!storyboard) return;
    
    setIsRegeneratingScene(sceneId);
    try {
      const sceneIndex = storyboard.scenes.findIndex(s => s.id === sceneId);
      const scene = storyboard.scenes[sceneIndex];
      
      // Update local state first
      setStoryboard(prev => {
        if (!prev) return null;
        const updatedScenes = [...prev.scenes];
        updatedScenes[sceneIndex] = { 
          ...updatedScenes[sceneIndex], 
          description: editDescription,
          status: 'generating'
        };
        return { ...prev, scenes: updatedScenes };
      });

      // Regenerate image with new description
      const newImagePrompt = `${editDescription}. ${selectedStyle.promptSuffix}`;
      const imageUrl = await generateSceneImage(newImagePrompt);
      
      setStoryboard(prev => {
        if (!prev) return null;
        const updatedScenes = [...prev.scenes];
        updatedScenes[sceneIndex] = { 
          ...updatedScenes[sceneIndex], 
          imageUrl,
          imagePrompt: newImagePrompt,
          status: 'completed'
        };
        return { ...prev, scenes: updatedScenes };
      });
      setEditingSceneId(null);
    } catch (error) {
      console.error("Failed to regenerate scene", error);
    } finally {
      setIsRegeneratingScene(null);
    }
  };

  const handleGenerateFinalVideo = async () => {
    if (!storyboard) return;

    // Check if key is selected
    if (!hasApiKey) {
      const confirmed = window.confirm("Veo AI video generation requires a paid Gemini API key. Would you like to select one now?");
      if (confirmed) {
        await handleSelectKey();
      } else {
        return;
      }
    }

    setIsGeneratingVideo(true);
    setVideoProgress('Initializing video generation...');
    setFinalVideoUrl(null);
    try {
      const videoUrl = useSeamless 
        ? await generateSeamlessVideo(storyboard, selectedStyle, setVideoProgress)
        : await generateFinalVideo(storyboard, selectedStyle, setVideoProgress);
      setFinalVideoUrl(videoUrl);
    } catch (error: any) {
      console.error("Video generation failed", error);
      let errorMessage = "Error generating video. Please try again.";
      
      if (error.message?.includes("PERMISSION_DENIED") || error.message?.includes("403")) {
        errorMessage = "Permission denied. Please ensure you have selected a valid paid Gemini API key with billing enabled.";
        setHasApiKey(false); // Reset key state to prompt again
      } else if (error.message?.includes("Requested entity was not found")) {
        errorMessage = "API key configuration error. Please select your API key again.";
        setHasApiKey(false);
      }
      
      setVideoProgress(errorMessage);
    } finally {
      setIsGeneratingVideo(false);
    }
  };

  const reset = () => {
    setStoryboard(null);
    setPrompt('');
    setIsPlaying(false);
    setCurrentSceneIndex(0);
    setFinalVideoUrl(null);
  };

  return (
    <div className="min-h-screen flex flex-col font-sans">
      {/* Header */}
      <header className="h-16 border-b border-white/10 flex items-center justify-between px-6 glass sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center">
            <Film className="text-black w-6 h-6" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight gradient-text">CineStyle AI</h1>
        </div>
        
        <div className="flex items-center gap-4">
          {storyboard && (
            <button 
              onClick={reset}
              className="text-sm text-white/60 hover:text-white transition-colors flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> New Project
            </button>
          )}
          <button className="p-2 hover:bg-white/5 rounded-full transition-colors">
            <Settings2 className="w-5 h-5 text-white/60" />
          </button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        {/* Sidebar - Style Presets */}
        <aside className="w-80 border-r border-white/10 overflow-y-auto p-6 hidden lg:block glass">
          <div className="mb-8">
            <h2 className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-4">Style Presets</h2>
            <div className="space-y-3">
              {STYLE_PRESETS.map((style) => (
                <button
                  key={style.id}
                  onClick={() => setSelectedStyle(style)}
                  className={`w-full group relative rounded-xl overflow-hidden aspect-video transition-all ${
                    selectedStyle.id === style.id && !selectedStyle.isCustom ? 'ring-2 ring-white' : 'opacity-60 hover:opacity-100'
                  }`}
                >
                  <img 
                    src={style.previewUrl} 
                    alt={style.name}
                    className="w-full h-full object-cover transition-transform group-hover:scale-110"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-3 text-left">
                    <span className="text-sm font-medium">{style.name}</span>
                    <div className="flex gap-1 mt-1">
                      {style.colors.map((c, i) => (
                        <div key={i} className="w-2 h-2 rounded-full" style={{ backgroundColor: c }} />
                      ))}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="mb-8">
            <h2 className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-4">Custom Style</h2>
            <div className="space-y-4">
              {/* Image Upload */}
              <div 
                onClick={() => fileInputRef.current?.click()}
                className={`relative aspect-video rounded-xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center gap-2 overflow-hidden ${
                  selectedStyle.id === 'custom-image' ? 'border-white bg-white/5' : 'border-white/10 hover:border-white/30'
                }`}
              >
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleImageUpload} 
                  accept="image/*" 
                  className="hidden" 
                />
                {customImage ? (
                  <>
                    <img src={customImage} className="absolute inset-0 w-full h-full object-cover opacity-40" />
                    {isAnalyzingImage ? (
                      <Loader2 className="w-6 h-6 animate-spin relative z-10" />
                    ) : (
                      <Upload className="w-6 h-6 relative z-10" />
                    )}
                    <span className="text-[10px] font-bold uppercase relative z-10">Change Image</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-6 h-6 text-white/20" />
                    <span className="text-[10px] font-bold uppercase text-white/20">Upload Reference</span>
                  </>
                )}
              </div>

              {/* Text Input */}
              <div className="space-y-2">
                <div className="relative">
                  <textarea
                    value={customStylePrompt}
                    onChange={(e) => setCustomStylePrompt(e.target.value)}
                    placeholder="Describe your style (e.g. 1970s polaroid, grainy, warm...)"
                    className="w-full h-24 bg-white/5 border border-white/10 rounded-xl p-3 text-xs focus:outline-none focus:ring-1 focus:ring-white/30 resize-none"
                  />
                  <button 
                    onClick={applyCustomTextStyle}
                    className="absolute bottom-2 right-2 p-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
                    title="Apply Style"
                  >
                    <Wand2 className="w-3 h-3" />
                  </button>
                </div>
                {selectedStyle.isCustom && (
                  <div className="flex items-center gap-2 text-[10px] text-white/40 bg-white/5 p-2 rounded-lg border border-white/5">
                    <Sparkles className="w-3 h-3" />
                    Active: {selectedStyle.name}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="mb-8">
            <h2 className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-4">Production Settings</h2>
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">Veo AI Access</span>
                <div className={`w-2 h-2 rounded-full ${hasApiKey ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]' : 'bg-red-500'}`} />
              </div>
              <p className="text-[10px] text-white/40 leading-relaxed">
                Video generation requires a paid Gemini API key. 
                <a 
                  href="https://ai.google.dev/gemini-api/docs/billing" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-white/60 hover:text-white underline ml-1"
                >
                  Learn about billing
                </a>
              </p>
              <button
                onClick={handleSelectKey}
                className="w-full py-2 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-2"
              >
                <Settings2 className="w-3 h-3" />
                {hasApiKey ? 'Change API Key' : 'Select API Key'}
              </button>
            </div>
          </div>

          <div className="mb-8">
            <h2 className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-4">Video Options</h2>
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs font-medium">Seamless Flow</span>
                  <span className="text-[9px] text-white/30 uppercase tracking-wider">Match Cut Transitions</span>
                </div>
                <button 
                  onClick={() => setUseSeamless(!useSeamless)}
                  className={`w-10 h-5 rounded-full transition-colors relative ${useSeamless ? 'bg-white' : 'bg-white/10'}`}
                >
                  <div className={`absolute top-1 w-3 h-3 rounded-full transition-all ${useSeamless ? 'right-1 bg-black' : 'left-1 bg-white/40'}`} />
                </button>
              </div>
              <p className="text-[10px] text-white/40 leading-relaxed italic">
                {useSeamless 
                  ? "Uses video extension to ensure the last frame of each scene matches the first frame of the next. Takes longer to render."
                  : "Generates the entire video in one pass. Faster, but transitions may be less precise."
                }
              </p>
            </div>
          </div>
        </aside>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto bg-[#050505] relative">
          {!storyboard ? (
            <div className="h-full flex flex-col items-center justify-center p-6 max-w-2xl mx-auto text-center">
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-8"
              >
                <div className="w-20 h-20 bg-white/5 rounded-3xl flex items-center justify-center mb-6 mx-auto border border-white/10">
                  <Sparkles className="w-10 h-10 text-white" />
                </div>
                <h2 className="text-4xl font-serif italic mb-4">What story will you tell?</h2>
                <p className="text-white/40 text-lg">
                  Describe your video idea and we'll generate a consistent storyboard with high-quality cinematic visuals.
                </p>
              </motion.div>

              <div className="w-full space-y-4">
                <div className="relative">
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="A lonely astronaut discovering a lush garden on a desolate moon..."
                    className="w-full h-32 bg-white/5 border border-white/10 rounded-2xl p-4 text-lg focus:outline-none focus:ring-2 focus:ring-white/20 transition-all resize-none placeholder:text-white/20"
                  />
                  <div className="absolute bottom-3 right-3 flex gap-2">
                    <button 
                      onClick={handleGenerate}
                      disabled={isGenerating || !prompt.trim()}
                      className="bg-white text-black px-6 py-2 rounded-xl font-medium flex items-center gap-2 hover:bg-white/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      {isGenerating ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Generating...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          Generate Video
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Mobile Style Selector */}
                <div className="lg:hidden">
                  <h3 className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-3 text-left">Selected Style</h3>
                  <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
                    {STYLE_PRESETS.map((style) => (
                      <button
                        key={style.id}
                        onClick={() => setSelectedStyle(style)}
                        className={`flex-shrink-0 w-32 aspect-video rounded-lg overflow-hidden relative ${
                          selectedStyle.id === style.id ? 'ring-2 ring-white' : 'opacity-50'
                        }`}
                      >
                        <img src={style.previewUrl} alt={style.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                          <span className="text-[10px] font-bold uppercase">{style.name}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 max-w-6xl mx-auto">
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h2 className="text-3xl font-serif italic mb-2">{storyboard.title}</h2>
                  <div className="flex items-center gap-3 text-white/40 text-sm">
                    <span className="flex items-center gap-1">
                      <Clapperboard className="w-4 h-4" />
                      {storyboard.scenes.length} Scenes
                    </span>
                    <span className="w-1 h-1 bg-white/20 rounded-full" />
                    <span className="flex items-center gap-1">
                      <Sparkles className="w-4 h-4" />
                      {STYLE_PRESETS.find(s => s.id === storyboard.styleId)?.name}
                    </span>
                  </div>
                </div>
                
                <div className="flex gap-3">
                  <button 
                    onClick={handleGenerateFinalVideo}
                    disabled={isGeneratingVideo || storyboard.scenes.some(s => s.status !== 'completed')}
                    className="bg-white text-black px-6 py-2 rounded-xl font-medium flex items-center gap-2 hover:bg-white/90 disabled:opacity-50 transition-all"
                  >
                    {isGeneratingVideo ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Generating Video...
                      </>
                    ) : (
                      <>
                        <Video className="w-4 h-4" />
                        Combine into Video
                      </>
                    )}
                  </button>
                  <button 
                    onClick={() => setIsPlaying(true)}
                    disabled={storyboard.scenes.some(s => s.status !== 'completed')}
                    className="p-2 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 transition-colors disabled:opacity-50"
                  >
                    <Play className="w-5 h-5 text-white/60" />
                  </button>
                </div>
              </div>

              {isGeneratingVideo && (
                <div className="mb-8 p-6 glass rounded-2xl flex flex-col items-center justify-center text-center gap-4">
                  <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center border border-white/10">
                    <Loader2 className="w-6 h-6 animate-spin text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-medium mb-1">Creating your cinematic masterpiece</h3>
                    <p className="text-white/40 text-sm">{videoProgress}</p>
                  </div>
                </div>
              )}

              {finalVideoUrl && (
                <div className="mb-12">
                  <h3 className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-4">Final Render</h3>
                  <div className="aspect-video rounded-3xl overflow-hidden border border-white/10 shadow-2xl bg-black relative group">
                    <video 
                      src={finalVideoUrl} 
                      controls 
                      className="w-full h-full object-contain"
                    />
                    <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                      <a 
                        href={finalVideoUrl} 
                        download="cinestyle-video.mp4"
                        className="p-3 bg-black/60 backdrop-blur-md rounded-full border border-white/10 hover:bg-black/80 transition-colors block"
                      >
                        <Download className="w-5 h-5" />
                      </a>
                    </div>
                  </div>
                </div>
              )}

              <h3 className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-4">Storyboard Scenes</h3>
              {/* Storyboard Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {storyboard.scenes.map((scene, index) => (
                  <motion.div
                    key={scene.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.1 }}
                    className="group glass rounded-2xl overflow-hidden flex flex-col relative"
                  >
                    <div className="aspect-video bg-white/5 relative overflow-hidden">
                      {scene.imageUrl ? (
                        <img 
                          src={scene.imageUrl} 
                          alt={`Scene ${index + 1}`} 
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                          {scene.status === 'generating' ? (
                            <>
                              <Loader2 className="w-8 h-8 animate-spin text-white/20" />
                              <span className="text-xs text-white/20 uppercase tracking-widest">Rendering Scene...</span>
                            </>
                          ) : (
                            <>
                              <ImageIcon className="w-8 h-8 text-white/10" />
                              <span className="text-xs text-white/10 uppercase tracking-widest">Waiting...</span>
                            </>
                          )}
                        </div>
                      )}
                      
                      <div className="absolute top-4 left-4 px-3 py-1 bg-black/60 backdrop-blur-md rounded-full text-[10px] font-bold uppercase tracking-widest border border-white/10 z-10">
                        Scene {index + 1} • {scene.timestamp}
                      </div>

                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 z-20">
                        <button 
                          onClick={() => startEditingScene(scene)}
                          className="p-3 bg-white text-black rounded-full hover:scale-110 transition-transform"
                        >
                          <Edit3 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>

                    <div className="p-5 flex-1 flex flex-col">
                      {editingSceneId === scene.id ? (
                        <div className="space-y-3">
                          <textarea
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            className="w-full h-24 bg-white/5 border border-white/20 rounded-xl p-3 text-sm focus:outline-none focus:ring-1 focus:ring-white/40 resize-none"
                          />
                          <div className="flex gap-2">
                            <button 
                              onClick={() => saveSceneEdit(scene.id)}
                              disabled={isRegeneratingScene === scene.id}
                              className="flex-1 bg-white text-black py-2 rounded-lg text-xs font-bold uppercase flex items-center justify-center gap-2 hover:bg-white/90 disabled:opacity-50"
                            >
                              {isRegeneratingScene === scene.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Check className="w-3 h-3" />
                              )}
                              Regenerate
                            </button>
                            <button 
                              onClick={() => setEditingSceneId(null)}
                              className="px-4 py-2 bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 transition-colors"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-white/80 text-sm leading-relaxed mb-4 line-clamp-3">
                          {scene.description}
                        </p>
                      )}
                      
                      <div className="mt-auto pt-4 border-t border-white/5 flex items-center justify-between">
                        <div className="text-[10px] text-white/30 uppercase tracking-widest font-mono">
                          {scene.status === 'completed' ? 'Ready' : scene.status}
                        </div>
                        <button className="text-white/20 hover:text-red-400 transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Video Player Modal (Slideshow) */}
      <AnimatePresence>
        {isPlaying && storyboard && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black flex items-center justify-center p-4 md:p-12"
          >
            <div className="absolute top-8 right-8 z-[110]">
              <button 
                onClick={() => setIsPlaying(false)}
                className="p-3 bg-white/10 hover:bg-white/20 rounded-full transition-colors"
              >
                <Plus className="w-6 h-6 rotate-45" />
              </button>
            </div>

            <div className="w-full max-w-6xl aspect-video relative group overflow-hidden rounded-3xl border border-white/10 shadow-2xl">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentSceneIndex}
                  initial={{ opacity: 0, scale: 1.1 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 1.5, ease: "easeInOut" }}
                  className="absolute inset-0"
                >
                  <img 
                    src={storyboard.scenes[currentSceneIndex].imageUrl} 
                    alt="Current Scene"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-60" />
                </motion.div>
              </AnimatePresence>

              {/* Subtitles / Info */}
              <div className="absolute bottom-12 left-12 right-12 z-10">
                <motion.div
                  key={`info-${currentSceneIndex}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 }}
                >
                  <span className="text-xs font-bold uppercase tracking-[0.3em] text-white/60 mb-2 block">
                    Scene {currentSceneIndex + 1} / {storyboard.scenes.length}
                  </span>
                  <p className="text-2xl font-serif italic max-w-3xl">
                    {storyboard.scenes[currentSceneIndex].description}
                  </p>
                </motion.div>
              </div>

              {/* Controls */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-6 opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={() => setCurrentSceneIndex(prev => Math.max(0, prev - 1))}
                  disabled={currentSceneIndex === 0}
                  className="p-2 hover:bg-white/10 rounded-full disabled:opacity-20"
                >
                  <ChevronLeft className="w-8 h-8" />
                </button>
                <div className="flex gap-2">
                  {storyboard.scenes.map((_, i) => (
                    <div 
                      key={i} 
                      className={`h-1 rounded-full transition-all duration-500 ${
                        i === currentSceneIndex ? 'w-8 bg-white' : 'w-2 bg-white/20'
                      }`} 
                    />
                  ))}
                </div>
                <button 
                  onClick={() => setCurrentSceneIndex(prev => Math.min(storyboard.scenes.length - 1, prev + 1))}
                  disabled={currentSceneIndex === storyboard.scenes.length - 1}
                  className="p-2 hover:bg-white/10 rounded-full disabled:opacity-20"
                >
                  <ChevronRight className="w-8 h-8" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

