/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { 
  Scale, 
  BrainCircuit, 
  Send, 
  ChevronRight, 
  UserCheck, 
  ShieldAlert,
  BookOpen,
  RefreshCw,
  Info,
  MessageSquare,
  Layout
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---

interface AnalysisResult {
  stage: number;
  level: string;
  explanation: string;
  keyQuote: string;
}

interface Dilemma {
  id: string;
  title: string;
  description: string;
}

// --- Constants ---

const DILEMMAS: Dilemma[] = [
  {
    id: 'heinz',
    title: 'Das Heinz-Dilemma',
    description: 'Eine Frau liegt im Sterben. Es gibt ein Medikament, das sie retten könnte, aber der Apotheker verlangt das Zehnfache der Herstellungskosten. Heinz, der Ehemann, kann das Geld nicht aufbringen. Soll er das Medikament stehlen?'
  },
  {
    id: 'whistleblower',
    title: 'Das Whistleblower-Dilemma',
    description: 'Du arbeitest in einer Firma und entdeckst, dass giftige Abfälle illegal in einen Fluss geleitet werden. Dein Chef sagt, wenn du es meldest, geht die Firma pleite und alle verlieren ihren Job. Was tust du?'
  },
  {
    id: 'ai',
    title: 'Das KI-Dilemma',
    description: 'Ein selbstfahrendes Auto muss entscheiden: Entweder es überfährt eine Gruppe von Schulkindern, die plötzlich auf die Straße rennen, oder es weicht aus und tötet dabei den Insassen des Autos. Wie sollte die KI programmiert sein?'
  }
];

const STAGES = [
  { 
    num: 1, 
    level: 'Präkonventionell', 
    title: 'Orientierung an Strafe und Gehorsam', 
    desc: 'Richtig ist, was nicht bestraft wird. Macht geht vor Recht.' 
  },
  { 
    num: 2, 
    level: 'Präkonventionell', 
    title: 'Instrumentell-relativistische Orientierung', 
    desc: 'Eine Hand wäscht die andere. Gegenseitigkeit als Tauschgeschäft.' 
  },
  { 
    num: 3, 
    level: 'Konventionell', 
    title: 'Orientierung an personengebundener Zustimmung', 
    desc: '"Good Boy / Nice Girl". Man will Erwartungen anderer entsprechen.' 
  },
  { 
    num: 4, 
    level: 'Konventionell', 
    title: 'Orientierung an Recht und Ordnung', 
    desc: 'Pflichtbewusstsein gegenüber der Gesellschaft und dem Gesetz.' 
  },
  { 
    num: 5, 
    level: 'Postkonventionell', 
    title: 'Legalistische Orientierung am Sozialvertrag', 
    desc: 'Gesetze sind Verträge, die dem Wohl aller dienen sollten, aber veränderbar sind.' 
  },
  { 
    num: 6, 
    level: 'Postkonventionell', 
    title: 'Orientierung an universellen ethischen Prinzipien', 
    desc: 'Gewissen entscheidet nach universellen Prinzipien (Gerechtigkeit, Menschenwürde).' 
  }
];

// --- Story Logic ---

interface StoryChoice {
  text: string;
  nextNode: string;
  moralHint: string;
  stage: number;
}

interface StoryNode {
  id: string;
  text: string;
  imagePrompt: string;
  choices: StoryChoice[];
  isEnd?: boolean;
}

const STORY_TREES: Record<string, Record<string, StoryNode>> = {
  heinz: {
    start: {
      id: 'start',
      text: 'Heinz’ Frau ist todkrank. Ein Medikament kostet 20.000€ – Heinz hat nur 2.000€. Der Apotheker bleibt hart. Was tut Heinz?',
      imagePrompt: 'A worried man looking at a glowing medicine bottle in a pharmacy window, cartoon style, vibrant colors',
      choices: [
        { text: 'Das Medikament nachts stehlen.', nextNode: 'steal_path', moralHint: 'Not kennt kein Gebot.', stage: 2 },
        { text: 'Einen Kredit bei Kredithaien aufnehmen.', nextNode: 'debt_path', moralHint: 'Regeln einhalten, egal wie.', stage: 4 }
      ]
    },
    steal_path: {
      id: 'steal_path',
      text: 'Heinz bricht ein. Er hat das Medikament, aber der Alarm schrillt. Sirenen kommen näher. Was macht er?',
      imagePrompt: 'A man in a dark pharmacy holding a medicine bottle, police lights outside, cartoon style',
      choices: [
        { text: 'Fliehen und verstecken.', nextNode: 'hide_path', moralHint: 'Angst vor Strafe.', stage: 1 },
        { text: 'Sich stellen, um die Frau zu retten.', nextNode: 'surrender_path', moralHint: 'Verantwortung übernehmen.', stage: 5 }
      ]
    },
    hide_path: {
      id: 'hide_path',
      text: 'Heinz entkommt. Die Frau wird gesund, aber ein Unschuldiger wird verhaftet. Was tut Heinz?',
      imagePrompt: 'A man looking guilty while his wife recovers, newspaper showing wrong arrest, cartoon style',
      choices: [
        { text: 'Schweigen für die eigene Freiheit.', nextNode: 'end_guilt', moralHint: 'Eigennutz.', stage: 2 },
        { text: 'Sich stellen für Gerechtigkeit.', nextNode: 'end_justice', moralHint: 'Universelle Werte.', stage: 6 }
      ]
    },
    surrender_path: {
      id: 'surrender_path',
      text: 'Heinz wird verhaftet. Vor Gericht sagt er: Leben ist wichtiger als Eigentum. Wie endet es?',
      imagePrompt: 'A man in a courtroom speaking to a judge, cartoon style',
      choices: [
        { text: 'Milde Strafe akzeptieren.', nextNode: 'end_social_contract', moralHint: 'Sozialvertrag.', stage: 5 },
        { text: 'Freispruch fordern.', nextNode: 'end_universal', moralHint: 'Höchstes Recht.', stage: 6 }
      ]
    },
    debt_path: {
      id: 'debt_path',
      text: 'Heinz leiht Geld bei Haien. Die Frau ist gesund, aber die Haie bedrohen nun seine Nachbarn. Was macht er?',
      imagePrompt: 'A man threatened by shadowy figures in an alley, cartoon style',
      choices: [
        { text: 'Nachbarn um Hilfe bitten.', nextNode: 'community_path', moralHint: 'Zusammenhalt.', stage: 3 },
        { text: 'Wieder einbrechen für Schulden.', nextNode: 'steal_path', moralHint: 'Teufelskreis.', stage: 2 }
      ]
    },
    community_path: {
      id: 'community_path',
      text: 'Die Nachbarn sammeln Geld, aber es reicht nicht. Die Haie setzen ein Ultimatum. Was nun?',
      imagePrompt: 'A group of neighbors standing together, looking determined, cartoon style',
      choices: [
        { text: 'Polizei einschalten.', nextNode: 'end_law', moralHint: 'Rechtssystem vertrauen.', stage: 4 },
        { text: 'Haie gemeinsam vertreiben.', nextNode: 'end_solidarity', moralHint: 'Gruppenloyalität.', stage: 3 }
      ]
    },
    end_guilt: { id: 'end_guilt', text: 'Heinz bleibt frei, aber seine Seele ist schwer. (Stufe 2)', imagePrompt: 'A lonely man in the rain, cartoon style', isEnd: true, choices: [] },
    end_justice: { id: 'end_justice', text: 'Heinz geht ins Gefängnis, aber sein Gewissen ist rein. (Stufe 6)', imagePrompt: 'A man behind bars smiling peacefully, cartoon style', isEnd: true, choices: [] },
    end_social_contract: { id: 'end_social_contract', text: 'Heinz wird zum Symbol für Reformen. (Stufe 5)', imagePrompt: 'A crowd with signs for a new law, cartoon style', isEnd: true, choices: [] },
    end_law: { id: 'end_law', text: 'Die Ordnung ist wiederhergestellt. (Stufe 4)', imagePrompt: 'Police arresting bad guys, cartoon style', isEnd: true, choices: [] },
    end_solidarity: { id: 'end_solidarity', text: 'Die Gemeinschaft schützt ihn, aber er lebt illegal. (Stufe 3)', imagePrompt: 'Heinz sharing a meal with neighbors, cartoon style', isEnd: true, choices: [] },
    end_universal: { id: 'end_universal', text: 'Das Urteil verändert die Welt. (Stufe 6)', imagePrompt: 'A globe with a heart icon, cartoon style', isEnd: true, choices: [] }
  },
  whistleblower: {
    start: {
      id: 'start',
      text: 'Du entdeckst, dass deine Firma Giftmüll in den Fluss leitet. Dein Chef droht mit Kündigung für alle, wenn du redest. Was tust du?',
      imagePrompt: 'A person looking at a toxic green pipe leaking into a river, cartoon style',
      choices: [
        { text: 'Es den Behörden melden.', nextNode: 'report_path', moralHint: 'Wahrheit über alles.', stage: 4 },
        { text: 'Schweigen, um Jobs zu retten.', nextNode: 'silence_path', moralHint: 'Loyalität zum Team.', stage: 3 }
      ]
    },
    report_path: {
      id: 'report_path',
      text: 'Die Behörden ermitteln. Die Firma wird versiegelt. Deine Kollegen beschimpfen dich als Verräter. Was machst du?',
      imagePrompt: 'A person standing alone while others point fingers, cartoon style',
      choices: [
        { text: 'Dich öffentlich rechtfertigen.', nextNode: 'justify_path', moralHint: 'Zustimmung suchen.', stage: 3 },
        { text: 'Die Konsequenzen schweigend tragen.', nextNode: 'end_duty', moralHint: 'Pflicht erfüllt.', stage: 4 }
      ]
    },
    justify_path: {
      id: 'justify_path',
      text: 'Du erklärst es im Fernsehen. Die Meinung ist gespalten. Ein Umweltverband bietet dir einen Job an. Nimmst du an?',
      imagePrompt: 'A person being interviewed on TV, cartoon style',
      choices: [
        { text: 'Ja, ich brauche das Geld.', nextNode: 'end_instrumental', moralHint: 'Eigennutz.', stage: 2 },
        { text: 'Nein, ich will kein Profit daraus schlagen.', nextNode: 'end_integrity', moralHint: 'Integrität.', stage: 6 }
      ]
    },
    silence_path: {
      id: 'silence_path',
      text: 'Du schweigst. Ein Kind im Dorf erkrankt durch das Wasser. Dein Gewissen plagt dich. Was tust du?',
      imagePrompt: 'A person looking at a sick child through a window, cartoon style',
      choices: [
        { text: 'Anonyme Beweise schicken.', nextNode: 'anonymous_path', moralHint: 'Risiko minimieren.', stage: 2 },
        { text: 'Jetzt doch alles offenlegen.', nextNode: 'report_path', moralHint: 'Späte Einsicht.', stage: 5 }
      ]
    },
    anonymous_path: {
      id: 'anonymous_path',
      text: 'Die Beweise reichen nicht aus. Die Firma macht weiter. Du wirst befördert. Wie lebst du damit?',
      imagePrompt: 'A person in a fancy office looking unhappy, cartoon style',
      choices: [
        { text: 'Den Erfolg genießen.', nextNode: 'end_punishment', moralHint: 'Keine Strafe, alles gut.', stage: 1 },
        { text: 'Innerlich kündigen.', nextNode: 'end_conflict', moralHint: 'Innerer Konflikt.', stage: 3 }
      ]
    },
    end_duty: { id: 'end_duty', text: 'Du hast das Gesetz geschützt, aber bist einsam. (Stufe 4)', imagePrompt: 'A person walking alone in a park, cartoon style', isEnd: true, choices: [] },
    end_instrumental: { id: 'end_instrumental', text: 'Du hast deinen Vorteil gesichert. (Stufe 2)', imagePrompt: 'A person holding a paycheck, cartoon style', isEnd: true, choices: [] },
    end_integrity: { id: 'end_integrity', text: 'Du bist ein Vorbild für Ethik geworden. (Stufe 6)', imagePrompt: 'A person standing on a mountain top, cartoon style', isEnd: true, choices: [] },
    end_punishment: { id: 'end_punishment', text: 'Du hast gelernt: Wer nicht erwischt wird, ist im Recht. (Stufe 1)', imagePrompt: 'A person laughing in an office, cartoon style', isEnd: true, choices: [] },
    end_conflict: { id: 'end_conflict', text: 'Du gehörst dazu, aber hast dich selbst verloren. (Stufe 3)', imagePrompt: 'A person in a crowd looking like a ghost, cartoon style', isEnd: true, choices: [] }
  },
  ai: {
    start: {
      id: 'start',
      text: 'Ein KI-Auto rast auf eine Gruppe Kinder zu. Bremsen versagen. Ausweichen tötet den Insassen. Was soll die KI tun?',
      imagePrompt: 'A futuristic car approaching a crosswalk with children, cartoon style',
      choices: [
        { text: 'Insassen opfern (Utilitarismus).', nextNode: 'utilitarian_path', moralHint: 'Größtes Glück für Viele.', stage: 5 },
        { text: 'Insassen schützen (Vertrag).', nextNode: 'contract_path', moralHint: 'Schutz des Käufers.', stage: 4 }
      ]
    },
    utilitarian_path: {
      id: 'utilitarian_path',
      text: 'Die KI opfert den Insassen. Die Welt feiert die "moralische KI", aber niemand kauft mehr diese Autos. Die Firma geht pleite. Was nun?',
      imagePrompt: 'A car crash with people cheering in the background, cartoon style',
      choices: [
        { text: 'Die Programmierung ändern.', nextNode: 'change_path', moralHint: 'Marktanpassung.', stage: 2 },
        { text: 'An den Werten festhalten.', nextNode: 'end_martyr', moralHint: 'Prinzipientreue.', stage: 6 }
      ]
    },
    contract_path: {
      id: 'contract_path',
      text: 'Die KI schützt den Insassen. Die Kinder sterben. Ein riesiger Proteststurm bricht los. Der Staat will die KI verbieten. Was sagst du?',
      imagePrompt: 'Protesters with signs against AI cars, cartoon style',
      choices: [
        { text: 'Das Gesetz muss befolgt werden.', nextNode: 'end_law_ai', moralHint: 'Recht und Ordnung.', stage: 4 },
        { text: 'Individuelle Freiheit ist wichtiger.', nextNode: 'end_liberty', moralHint: 'Freiheitsrechte.', stage: 5 }
      ]
    },
    change_path: {
      id: 'change_path',
      text: 'Die neue KI lässt den Besitzer entscheiden. Das führt zu Chaos auf den Straßen. Jeder programmiert anders. Was ist die Lösung?',
      imagePrompt: 'Cars driving chaotically on a highway, cartoon style',
      choices: [
        { text: 'Strenge staatliche Regeln.', nextNode: 'end_law_ai', moralHint: 'Sicherheit durch Ordnung.', stage: 4 },
        { text: 'Ein globales Ethik-Komitee.', nextNode: 'end_global_ethics', moralHint: 'Weltweite Prinzipien.', stage: 6 }
      ]
    },
    end_martyr: { id: 'end_martyr', text: 'Die Firma stirbt für ihre Werte. (Stufe 6)', imagePrompt: 'A glowing light in a dark factory, cartoon style', isEnd: true, choices: [] },
    end_law_ai: { id: 'end_law_ai', text: 'Der Staat übernimmt die Kontrolle. (Stufe 4)', imagePrompt: 'A government building with a shield, cartoon style', isEnd: true, choices: [] },
    end_liberty: { id: 'end_liberty', text: 'Der Einzelne entscheidet über Leben und Tod. (Stufe 5)', imagePrompt: 'A person holding a steering wheel, cartoon style', isEnd: true, choices: [] },
    end_global_ethics: { id: 'end_global_ethics', text: 'Die Menschheit einigt sich auf universelle KI-Regeln. (Stufe 6)', imagePrompt: 'People of all nations shaking hands, cartoon style', isEnd: true, choices: [] }
  }
};

// --- App Component ---

export default function App() {
  const [activeTab, setActiveTab] = useState<'analyzer' | 'stages' | 'critique' | 'storybook'>('storybook');
  const [selectedDilemma, setSelectedDilemma] = useState<Dilemma>(DILEMMAS[0]);
  const [userInput, setUserInput] = useState('');
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // --- Story State ---
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [currentStoryNode, setCurrentStoryNode] = useState<string>('start');
  const [sceneImage, setSceneImage] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);

  const analyzeReasoning = async () => {
    if (!userInput.trim()) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      const response = await genAI.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Analysiere die folgende moralische Begründung im Kontext von Lawrence Kohlbergs Stufen der moralischen Entwicklung. 
        Dilemma: ${selectedDilemma.title} - ${selectedDilemma.description}
        Antwort des Schülers: "${userInput}"
        
        Gib das Ergebnis im JSON-Format zurück mit:
        - stage (Zahl 1-6)
        - level (Name der Ebene)
        - explanation (Warum passt diese Antwort zu dieser Stufe? Max 3 Sätze)
        - keyQuote (Ein prägnanter Satz, der die Logik dieser Stufe zusammenfasst)`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              stage: { type: Type.NUMBER },
              level: { type: Type.STRING },
              explanation: { type: Type.STRING },
              keyQuote: { type: Type.STRING }
            },
            required: ["stage", "level", "explanation", "keyQuote"]
          }
        }
      });

      const result = JSON.parse(response.text);
      setAnalysis(result);
    } catch (err) {
      console.error(err);
      setError("Fehler bei der Analyse. Bitte versuche es erneut.");
    } finally {
      setLoading(false);
    }
  };

  const generateSceneImage = async (prompt: string) => {
    setImageLoading(true);
    try {
      const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      const response = await genAI.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: [{ text: prompt }],
        config: {
          imageConfig: { aspectRatio: "16:9" }
        }
      });
      
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          setSceneImage(`data:image/png;base64,${part.inlineData.data}`);
          break;
        }
      }
    } catch (err) {
      console.error("Image generation failed:", err);
      setSceneImage(`https://picsum.photos/seed/${encodeURIComponent(prompt)}/800/450`);
    } finally {
      setImageLoading(false);
    }
  };

  React.useEffect(() => {
    if (activeTab === 'storybook' && activeStoryId) {
      generateSceneImage(STORY_TREES[activeStoryId][currentStoryNode].imagePrompt);
    }
  }, [currentStoryNode, activeTab, activeStoryId]);

  const handleChoice = (nextNode: string) => {
    setCurrentStoryNode(nextNode);
  };

  const startStory = (id: string) => {
    setActiveStoryId(id);
    setCurrentStoryNode('start');
  };

  const resetStory = () => {
    setActiveStoryId(null);
    setCurrentStoryNode('start');
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-900 font-sans selection:bg-indigo-100">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white/70 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="bg-indigo-600 p-2.5 rounded-2xl text-white shadow-lg shadow-indigo-200">
              <Scale size={26} />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">Moral-Kompass</h1>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Live Lernumgebung</p>
              </div>
            </div>
          </div>
          <nav className="hidden lg:flex items-center gap-2 bg-slate-100/50 p-1.5 rounded-2xl border border-slate-200">
            <TabButton active={activeTab === 'storybook'} onClick={() => setActiveTab('storybook')} icon={<BookOpen size={18} />} label="Storybook" />
            <TabButton active={activeTab === 'analyzer'} onClick={() => setActiveTab('analyzer')} icon={<BrainCircuit size={18} />} label="Analyse" />
            <TabButton active={activeTab === 'stages'} onClick={() => setActiveTab('stages')} icon={<Scale size={18} />} label="Stufen" />
            <TabButton active={activeTab === 'critique'} onClick={() => setActiveTab('critique')} icon={<ShieldAlert size={18} />} label="Kritik" />
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12">
        <AnimatePresence mode="wait">
          {activeTab === 'storybook' && (
            <motion.div 
              key="storybook"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.02 }}
              className="space-y-8"
            >
              {!activeStoryId ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <DilemmaCard 
                    title="Heinz-Dilemma" 
                    desc="Ein Ehemann stiehlt Medizin für seine kranke Frau." 
                    icon={<UserCheck className="text-indigo-600" />}
                    onClick={() => startStory('heinz')}
                  />
                  <DilemmaCard 
                    title="Whistleblower" 
                    desc="Wahrheit oder Loyalität? Ein Giftmüll-Skandal." 
                    icon={<ShieldAlert className="text-amber-600" />}
                    onClick={() => startStory('whistleblower')}
                  />
                  <DilemmaCard 
                    title="KI-Ethik" 
                    desc="Wer soll leben? Das Auto muss entscheiden." 
                    icon={<BrainCircuit className="text-emerald-600" />}
                    onClick={() => startStory('ai')}
                  />
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-[3rem] overflow-hidden shadow-2xl shadow-indigo-100/50">
                  <div className="aspect-video bg-slate-100 relative">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={currentStoryNode}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="w-full h-full"
                      >
                        {sceneImage ? (
                          <img 
                            src={sceneImage} 
                            alt="Story Scene" 
                            className={`w-full h-full object-cover transition-opacity duration-1000 ${imageLoading ? 'opacity-30' : 'opacity-100'}`}
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <RefreshCw className="animate-spin text-slate-300" size={48} />
                          </div>
                        )}
                      </motion.div>
                    </AnimatePresence>
                    {imageLoading && (
                      <div className="absolute inset-0 flex items-center justify-center bg-white/10 backdrop-blur-sm">
                        <RefreshCw className="animate-spin text-indigo-600" size={32} />
                      </div>
                    )}
                    <button 
                      onClick={resetStory}
                      className="absolute top-6 left-6 p-3 bg-white/90 backdrop-blur-md rounded-2xl shadow-xl hover:bg-white transition-all text-slate-600"
                    >
                      <ChevronRight size={20} className="rotate-180" />
                    </button>
                  </div>
                  
                  <div className="p-12 space-y-10">
                    <div className="space-y-4">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-indigo-600" />
                        <p className="text-xs font-bold text-indigo-600 uppercase tracking-widest">Szenario</p>
                      </div>
                      <h2 className="text-3xl md:text-4xl font-serif leading-tight text-slate-900">
                        {STORY_TREES[activeStoryId][currentStoryNode].text}
                      </h2>
                    </div>

                    {!STORY_TREES[activeStoryId][currentStoryNode].isEnd ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {STORY_TREES[activeStoryId][currentStoryNode].choices.map((choice, idx) => (
                          <button
                            key={idx}
                            onClick={() => handleChoice(choice.nextNode)}
                            className="group p-8 bg-slate-50 hover:bg-indigo-600 border border-slate-200 hover:border-indigo-500 rounded-[2rem] text-left transition-all duration-500 hover:scale-[1.02] hover:shadow-xl hover:shadow-indigo-200"
                          >
                            <div className="flex items-start gap-5">
                              <div className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center text-slate-400 group-hover:text-indigo-600 font-bold text-lg shrink-0 shadow-sm">
                                {idx + 1}
                              </div>
                              <div className="space-y-2">
                                <p className="font-bold text-slate-800 group-hover:text-white transition-colors text-lg">
                                  {choice.text}
                                </p>
                                <p className="text-xs text-slate-400 group-hover:text-indigo-100 transition-colors italic leading-relaxed">
                                  "{choice.moralHint}"
                                </p>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-8 pt-6">
                        <div className="bg-indigo-50 border border-indigo-100 rounded-3xl p-6 text-indigo-900 text-center max-w-lg">
                          <p className="font-bold text-lg mb-2">Ende der Geschichte</p>
                          <p className="text-sm opacity-80">Du hast eine moralische Entwicklungslinie abgeschlossen. Reflektiere deine Entscheidungen!</p>
                        </div>
                        <button
                          onClick={resetStory}
                          className="flex items-center gap-3 px-10 py-5 bg-slate-900 text-white rounded-[1.5rem] font-bold hover:bg-slate-800 transition-all shadow-2xl shadow-slate-300"
                        >
                          <RefreshCw size={22} />
                          Anderes Dilemma wählen
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'analyzer' && (
            <motion.div 
              key="analyzer"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <section className="bg-white border border-slate-200 rounded-[3rem] p-10 shadow-xl shadow-slate-200/50">
                <div className="flex flex-col lg:flex-row gap-12">
                  <div className="flex-1 space-y-8">
                    <div className="space-y-4">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Schritt 1: Dilemma wählen</label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {DILEMMAS.map((d) => (
                          <button
                            key={d.id}
                            onClick={() => { setSelectedDilemma(d); setAnalysis(null); }}
                            className={`p-5 rounded-3xl text-left transition-all border-2 ${
                              selectedDilemma.id === d.id 
                                ? 'bg-indigo-50 border-indigo-600 ring-8 ring-indigo-500/5' 
                                : 'bg-slate-50 border-transparent hover:border-slate-200'
                            }`}
                          >
                            <h3 className="font-bold text-sm mb-1">{d.title}</h3>
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] text-slate-400">Wählen</span>
                              <ChevronRight size={14} className={selectedDilemma.id === d.id ? 'text-indigo-600' : 'text-slate-300'} />
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="p-8 bg-slate-50 rounded-[2rem] border border-slate-100 italic text-slate-600 leading-relaxed relative">
                      <div className="absolute -top-3 -left-3 bg-white p-2 rounded-xl border border-slate-200 text-slate-400">
                        <MessageSquare size={16} />
                      </div>
                      "{selectedDilemma.description}"
                    </div>

                    <div className="space-y-4">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Schritt 2: Deine Begründung</label>
                      <textarea
                        value={userInput}
                        onChange={(e) => setUserInput(e.target.value)}
                        placeholder="Warum würdest du so handeln? Erkläre deine moralische Logik..."
                        className="w-full h-48 p-6 bg-white border-2 border-slate-100 rounded-[2rem] focus:ring-8 focus:ring-indigo-500/5 focus:border-indigo-600 outline-none transition-all resize-none text-lg"
                      />
                    </div>

                    <button
                      onClick={analyzeReasoning}
                      disabled={loading || !userInput.trim()}
                      className="w-full py-6 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 text-white rounded-[2rem] font-bold flex items-center justify-center gap-3 transition-all shadow-2xl shadow-indigo-200"
                    >
                      {loading ? <RefreshCw className="animate-spin" size={24} /> : <BrainCircuit size={24} />}
                      {loading ? 'KI analysiert...' : 'Moralische Stufe ermitteln'}
                    </button>
                    {error && <p className="text-red-500 text-sm text-center font-medium">{error}</p>}
                  </div>

                  <div className="lg:w-96">
                    <div className="sticky top-32 bg-slate-900 rounded-[3rem] p-10 text-white min-h-[500px] flex flex-col items-center justify-center text-center relative overflow-hidden shadow-2xl shadow-indigo-900/20">
                      <AnimatePresence mode="wait">
                        {analysis ? (
                          <motion.div
                            key="result"
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="space-y-8 z-10"
                          >
                            <div className="w-24 h-24 bg-indigo-500 rounded-[2rem] flex items-center justify-center text-white text-4xl font-bold mx-auto shadow-2xl shadow-indigo-500/40 rotate-12">
                              {analysis.stage}
                            </div>
                            <div className="space-y-2">
                              <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-[0.3em]">{analysis.level}</p>
                              <h4 className="text-2xl font-bold">Stufe {analysis.stage}</h4>
                            </div>
                            <p className="text-slate-300 leading-relaxed text-sm">
                              {analysis.explanation}
                            </p>
                            <div className="pt-8 border-t border-white/10">
                              <p className="text-xs italic text-slate-500">"{analysis.keyQuote}"</p>
                            </div>
                          </motion.div>
                        ) : (
                          <div className="space-y-6 text-slate-500">
                            <BrainCircuit size={64} className="mx-auto opacity-10" />
                            <p className="text-sm px-8 leading-relaxed">Schreibe links deine Begründung, um eine KI-gestützte Analyse deiner moralischen Stufe zu erhalten.</p>
                          </div>
                        )}
                      </AnimatePresence>
                      {/* Decorative elements */}
                      <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-[100px]" />
                      <div className="absolute bottom-0 left-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-[100px]" />
                    </div>
                  </div>
                </div>
              </section>
            </motion.div>
          )}

          {activeTab === 'stages' && (
            <motion.div 
              key="stages"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-8"
            >
              {STAGES.map((stage) => (
                <div key={stage.num} className="bg-white border border-slate-200 rounded-[2.5rem] p-8 hover:shadow-2xl hover:shadow-indigo-100 transition-all duration-500 group">
                  <div className="flex items-start gap-6">
                    <div className="w-16 h-16 rounded-[1.5rem] bg-slate-50 flex items-center justify-center text-2xl font-bold text-slate-300 group-hover:bg-indigo-600 group-hover:text-white transition-all duration-500 shadow-sm">
                      {stage.num}
                    </div>
                    <div className="flex-1 space-y-3">
                      <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest">{stage.level}</p>
                      <h3 className="font-bold text-xl leading-tight text-slate-900">{stage.title}</h3>
                      <p className="text-sm text-slate-500 leading-relaxed">{stage.desc}</p>
                    </div>
                  </div>
                </div>
              ))}
            </motion.div>
          )}

          {activeTab === 'critique' && (
            <motion.div 
              key="critique"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.02 }}
              className="space-y-12"
            >
              <div className="bg-slate-900 text-white rounded-[4rem] p-16 relative overflow-hidden shadow-2xl shadow-slate-300">
                <div className="relative z-10 max-w-3xl space-y-8">
                  <div className="inline-block px-4 py-1.5 bg-indigo-500/20 border border-indigo-500/30 rounded-full text-indigo-400 text-[10px] font-bold uppercase tracking-widest">
                    Carol Gilligan
                  </div>
                  <h2 className="text-5xl font-serif italic leading-tight">"In a Different Voice"</h2>
                  <p className="text-slate-400 text-xl leading-relaxed">
                    Gilligan kritisierte, dass Kohlbergs Modell nur auf männlichen Probanden basierte und 
                    <span className="text-white font-bold"> Gerechtigkeit </span> über <span className="text-white font-bold"> Fürsorge</span> stellte.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-6">
                    <div className="bg-white/5 backdrop-blur-md rounded-[2rem] p-8 border border-white/10">
                      <div className="w-12 h-12 bg-indigo-500/20 rounded-2xl flex items-center justify-center text-indigo-400 mb-4">
                        <Scale size={24} />
                      </div>
                      <h4 className="font-bold text-lg mb-2">Gerechtigkeitsethik</h4>
                      <p className="text-sm text-slate-500 leading-relaxed">Fokus auf abstrakte Regeln, Rechte und Autonomie. (Kohlberg)</p>
                    </div>
                    <div className="bg-white/5 backdrop-blur-md rounded-[2rem] p-8 border border-white/10">
                      <div className="w-12 h-12 bg-emerald-500/20 rounded-2xl flex items-center justify-center text-emerald-400 mb-4">
                        <UserCheck size={24} />
                      </div>
                      <h4 className="font-bold text-lg mb-2">Fürsorgeethik</h4>
                      <p className="text-sm text-slate-500 leading-relaxed">Fokus auf Beziehungen, Verantwortung und Empathie. (Gilligan)</p>
                    </div>
                  </div>
                </div>
                <div className="absolute -right-20 -bottom-20 w-96 h-96 bg-indigo-500/10 rounded-full blur-[120px]" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <CritiqueCard 
                  title="Kultureller Bias" 
                  text="Ist das Modell universell? In kollektivistischen Kulturen wird Gemeinschaft oft höher gewichtet als individuelle Rechte." 
                  icon={<Scale className="text-indigo-400" />}
                />
                <CritiqueCard 
                  title="Urteil vs. Handeln" 
                  text="Moralische Kompetenz ist nicht gleich moralisches Verhalten. Wissen, was richtig ist, bedeutet nicht, es auch zu tun." 
                  icon={<ShieldAlert className="text-amber-400" />}
                />
                <CritiqueCard 
                  title="Stufen-Hierarchie" 
                  text="Ist Stufe 6 wirklich 'besser'? Oder sind es einfach unterschiedliche Strategien, soziale Komplexität zu bewältigen?" 
                  icon={<Info className="text-emerald-400" />}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="max-w-6xl mx-auto px-6 py-16 border-t border-slate-200 mt-20">
        <div className="flex flex-col md:flex-row justify-between items-center gap-8 text-slate-400 text-sm">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center">
              <Scale size={16} />
            </div>
            <span className="font-bold tracking-tight text-slate-500">Praktische Philosophie</span>
          </div>
          <div className="flex gap-10 font-medium">
            <a href="#" className="hover:text-indigo-600 transition-colors">Methodik</a>
            <a href="#" className="hover:text-indigo-600 transition-colors">Quellen</a>
            <a href="#" className="hover:text-indigo-600 transition-colors">Datenschutz</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

// --- Sub-components ---

function TabButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button
      onClick={onClick}
      className={`px-6 py-3 rounded-2xl flex items-center gap-3 text-sm font-bold transition-all duration-300 ${
        active 
          ? 'bg-white text-indigo-600 shadow-xl shadow-indigo-100/50 border border-slate-200' 
          : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/50'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function DilemmaCard({ title, desc, icon, onClick }: { title: string, desc: string, icon: React.ReactNode, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className="bg-white border border-slate-200 rounded-[2.5rem] p-10 text-left hover:shadow-2xl hover:shadow-indigo-100 transition-all duration-500 group relative overflow-hidden"
    >
      <div className="w-16 h-16 bg-slate-50 rounded-[1.5rem] flex items-center justify-center mb-8 group-hover:scale-110 transition-transform duration-500">
        {React.cloneElement(icon as React.ReactElement, { size: 32 })}
      </div>
      <h3 className="text-2xl font-bold mb-3 text-slate-900">{title}</h3>
      <p className="text-slate-500 leading-relaxed mb-6">{desc}</p>
      <div className="flex items-center gap-2 text-indigo-600 font-bold text-sm">
        Story starten <ChevronRight size={16} className="group-hover:translate-x-1 transition-transform" />
      </div>
      <div className="absolute -right-10 -bottom-10 w-32 h-32 bg-indigo-500/5 rounded-full blur-3xl group-hover:bg-indigo-500/10 transition-colors" />
    </button>
  );
}

function CritiqueCard({ title, text, icon }: { title: string, text: string, icon: React.ReactNode }) {
  return (
    <div className="bg-white border border-slate-200 rounded-[2.5rem] p-10 space-y-6 hover:shadow-xl transition-shadow">
      <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center">
        {React.cloneElement(icon as React.ReactElement, { size: 24 })}
      </div>
      <h3 className="font-bold text-xl text-slate-900">{title}</h3>
      <p className="text-sm text-slate-500 leading-relaxed">{text}</p>
    </div>
  );
}
