import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import { Play, Pause } from 'lucide-react';

const CountyDetail: React.FC = () => {
  const { countyName } = useParams<{ countyName: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedYear, setSelectedYear] = useState<number>(2001);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const playInterval = useRef<any>(null);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data.json`)
      .then(res => res.json())
      .then(d => {
        setData(d);
        setLoading(false);
      })
      .catch(e => {
        console.error(e);
        setLoading(false);
      });
  }, []);

  // Animation Loop
  useEffect(() => {
    if (isPlaying) {
      playInterval.current = setInterval(() => {
        setSelectedYear(prev => {
          if (prev >= 2022) {
            setIsPlaying(false);
            return 2022;
          }
          return prev + 1;
        });
      }, 800);
    } else {
      clearInterval(playInterval.current);
    }
    return () => clearInterval(playInterval.current);
  }, [isPlaying]);

  if (loading || !data) return <div className="flex justify-center items-center h-screen">Loading...</div>;

  const countyData = data.county_data[countyName || 'Durham'];
  const stateData = data.state_data;

  if (!countyData) return <div>County not found</div>;

  const currentRec = countyData.find((r: any) => r.Year === selectedYear) || {};
  const currentStateRec = stateData.find((r: any) => r.Year === selectedYear) || {};

  // --- Data Normalization for Radar Chart (0-100) ---
  // We need to define max values for normalization roughly based on max seen in data
  const normalize = (val: number, max: number, inverse = false) => {
    if (val === undefined || val === null) return 50; // Default neutral
    let score = (val / max) * 100;
    if (score > 100) score = 100;
    if (inverse) score = 100 - score;
    return Math.round(score);
  };

  // 1. Economic: Income (Max ~70k)
  const scoreEcon = normalize(currentRec.Income_Per_Capita, 70000);
  
  // 2. Air Quality: AQI (Inverse, Max ~100 for "good" range scaling, but bad can go higher. Let's say 0 is best, 100 is bad. Inverse it.)
  // Standard: 0-50 Good. If AQI is 30, score should be high (clean).
  // Let's say Max reference is 100. If AQI is 20, score is 80.
  const scoreAir = normalize(currentRec['O3 AQI'] || 40, 100, true);
  
  // 3. Climate: Temp (Stable is good? Or just normalized temp). 
  // Proposal says "Stability". Let's use "Inverse of Extreme Heat Days" if available.
  const scoreClimate = normalize(currentStateRec['Climate_Extreme_Heat_Days'] || 0, 20, true);
  
  // 4. Land: Green space. State data `Land_Forest_Pct`. Max 100.
  const scoreLand = normalize(currentStateRec['Land_Forest_Pct'] || 50, 100);
  
  // 5. Energy: Renewable %. State data `Energy_Renewable_Pct`. Max ~20.
  const scoreEnergy = normalize(currentStateRec['Energy_Renewable_Pct'] || 5, 20);

  const radarOption = {
    title: { text: 'Sustainability 5-Dim Score', left: 'center' },
    tooltip: {},
    radar: {
      indicator: [
        { name: 'Economic (Income)', max: 100 },
        { name: 'Air Quality (Clean)', max: 100 },
        { name: 'Climate Stability', max: 100 },
        { name: 'Land Health (Forest)', max: 100 },
        { name: 'Energy (Renewable)', max: 100 }
      ],
      radius: '65%',
      center: ['50%', '55%']
    },
    series: [{
      name: 'Score',
      type: 'radar',
      areaStyle: { color: 'rgba(59, 130, 246, 0.2)' },
      lineStyle: { color: '#3b82f6', width: 2 },
      data: [
        {
          value: [scoreEcon, scoreAir, scoreClimate, scoreLand, scoreEnergy],
          name: `${countyName} ${selectedYear}`
        }
      ]
    }]
  };

  // --- Detailed Charts ---
  
  // Chart 1: Economic Dual Axis (Income vs Establishments)
  // Using Retail Establishments as a proxy for business activity
  const years = countyData.map((r: any) => r.Year).filter((y: number) => y >= 2000);
  const chartEconOption = {
    tooltip: { trigger: 'axis' },
    legend: { data: ['Income', 'Retail Est.'] },
    xAxis: { type: 'category', data: years },
    yAxis: [
        { type: 'value', name: 'Income ($)', position: 'left' },
        { type: 'value', name: 'Count', position: 'right' }
    ],
    series: [
        { 
            name: 'Income', 
            type: 'line', 
            data: countyData.map((r: any) => r.Income_Per_Capita),
            smooth: true,
            yAxisIndex: 0
        },
        {
            name: 'Retail Est.',
            type: 'bar',
            data: countyData.map((r: any) => r['Retail Establishments with Payroll']),
            yAxisIndex: 1,
            itemStyle: { opacity: 0.5 }
        }
    ]
  };

  // Chart 2: Environmental Trends (AQI vs Forest Coverage)
  // Mix County AQI and State Forest (since we lack county forest data)
  const chartEnvOption = {
    tooltip: { trigger: 'axis' },
    legend: { data: ['O3 AQI', 'State Forest %'] },
    xAxis: { type: 'category', data: years },
    yAxis: [
        { type: 'value', name: 'AQI' },
        { type: 'value', name: '%' }
    ],
    series: [
        { 
            name: 'O3 AQI', 
            type: 'line', 
            data: countyData.map((r: any) => r['O3 AQI']),
            smooth: true,
            areaStyle: { opacity: 0.1 }
        },
        {
            name: 'State Forest %',
            type: 'line',
            data: stateData.map((r: any) => r['Land_Forest_Pct']),
            smooth: true,
            lineStyle: { type: 'dashed' }
        }
    ]
  };

  return (
    <div className="mt-6 space-y-12">
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-end border-b border-slate-100 pb-6">
        <div className="flex flex-col gap-4">
            <h1 className="text-4xl font-light text-slate-900 tracking-tight">
                {countyName}
            </h1>
            {/* Horizontal Selection */}
            <div className="flex items-center gap-6">
                {['Durham', 'Wake', 'Orange'].map(c => (
                    <button 
                        key={c}
                        onClick={() => navigate(`/county/${c}`)}
                        className={`text-sm font-medium transition-colors ${
                            countyName === c 
                                ? "text-slate-900 border-b-2 border-slate-900 pb-0.5" 
                                : "text-slate-400 hover:text-slate-600"
                        }`}
                    >
                        {c}
                    </button>
                ))}
            </div>
        </div>
        
        <div className="flex items-center gap-6">
             <button 
                onClick={() => setIsPlaying(!isPlaying)}
                className="text-slate-400 hover:text-blue-600 transition-colors"
             >
                {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6" />}
             </button>
             
             <div className="flex items-center gap-3">
                <span className="font-mono text-xl text-slate-900">{selectedYear}</span>
                <input 
                    type="range" 
                    min="2001" 
                    max="2022" 
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                    className="w-32 h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-black"
                />
             </div>
        </div>
      </header>

      {/* Top Section: Radar & Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-16">
        {/* Radar */}
        <div className="h-[400px] lg:border-r border-slate-100 pr-8">
            <h2 className="text-sm font-medium text-slate-400 uppercase tracking-wider mb-6">Sustainability Score</h2>
            <ReactECharts option={radarOption} style={{ height: '320px' }} />
        </div>

        {/* Stats Grid - Clean Typography */}
        <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10 align-start">
            <StatCard 
                title="Income" 
                value={`$${(currentRec.Income_Per_Capita || 0).toLocaleString()}`}
                score={scoreEcon}
            />
            <StatCard 
                title="Air Quality (AQI)" 
                value={`${Math.round(currentRec['O3 AQI'] || 0)}`}
                score={scoreAir}
            />
            <StatCard 
                title="Extreme Heat Days" 
                value={`${currentStateRec['Climate_Extreme_Heat_Days']?.toFixed(1) || 0}`}
                score={scoreClimate}
                inverse 
            />
            <StatCard 
                title="Renewable Energy" 
                value={`${currentStateRec['Energy_Renewable_Pct']?.toFixed(1) || 0}%`}
                score={scoreEnergy}
            />
        </div>
      </div>

      {/* Deep Dive Charts */}
      <div className="pt-8 border-t border-slate-100">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
            <div>
                <h2 className="text-sm font-medium text-slate-400 uppercase tracking-wider mb-6">
                    Economy vs Business
                </h2>
                <ReactECharts option={chartEconOption} style={{ height: '350px' }} />
            </div>
            <div>
                <h2 className="text-sm font-medium text-slate-400 uppercase tracking-wider mb-6">
                    Environment Trend
                </h2>
                <ReactECharts option={chartEnvOption} style={{ height: '350px' }} />
            </div>
          </div>
      </div>
    </div>
  );
};

const StatCard = ({ title, value, score }: any) => {
    // Minimal bar color
    let barColor = 'bg-slate-900';
    if (score < 40) barColor = 'bg-rose-400';
    else if (score < 70) barColor = 'bg-amber-400';
    else barColor = 'bg-emerald-400';

    return (
        <div className="flex flex-col">
            <div className="flex justify-between items-end mb-2">
                <span className="text-sm text-slate-400">{title}</span>
                <span className="text-2xl font-light text-slate-900">{value}</span>
            </div>
            <div className="w-full bg-slate-100 h-1 rounded-full overflow-hidden">
                <div 
                    className={`h-full ${barColor} transition-all duration-500`} 
                    style={{ width: `${score}%` }}
                ></div>
            </div>
        </div>
    )
};

export default CountyDetail;

