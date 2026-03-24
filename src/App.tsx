import React, { useState, useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Text, Float, Stars, Sky, ContactShadows, Environment } from '@react-three/drei';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'motion/react';
import { Zap, Activity, AlertCircle, Factory, Building2, UtilityPole, Home as HomeIcon, ChevronRight } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---

interface SystemNode {
  id: string;
  type: 'generation' | 'substation' | 'transmission' | 'distribution' | 'consumer';
  name: string;
  voltage: string;
  position: [number, number, number];
  description: string;
  details: string[];
}

interface Connection {
  from: string;
  to: string;
  voltage: string;
}

// --- Constants ---

const NODES: SystemNode[] = [
  {
    id: 'gen-1',
    type: 'generation',
    name: '01. Power Station',
    voltage: '11 kV - 25 kV',
    position: [-20, 0, 0],
    description: 'Electricity is generated using various sources like coal, gas, hydro, or nuclear.',
    details: ['Generator Voltage: 11-25kV', 'Frequency: 50/60 Hz', 'High Current Output']
  },
  {
    id: 'sub-stepup',
    type: 'substation',
    name: '02. Step-up Substation',
    voltage: '11 kV → 500 kV',
    position: [-12, 0, 0],
    description: 'Increases voltage for efficient long-distance transmission, reducing energy loss.',
    details: ['Transformer Type: Step-up', 'Reduces I²R Losses', 'Switchgear & Protection']
  },
  {
    id: 'trans-tower-1',
    type: 'transmission',
    name: '03. Transmission Grid',
    voltage: '500 kV',
    position: [-4, 0, 0],
    description: 'High-voltage lines carry bulk electricity over long distances across the country.',
    details: ['AC or DC Transmission', 'Steel Lattice Towers', 'Bundle Conductors']
  },
  {
    id: 'sub-primary',
    type: 'substation',
    name: '04. Primary Substation',
    voltage: '500 kV → 66 kV',
    position: [4, 0, 0],
    description: 'First stage of stepping down voltage for regional sub-transmission.',
    details: ['Bulk Supply Point', 'Regional Distribution', 'Voltage Regulation']
  },
  {
    id: 'sub-secondary',
    type: 'substation',
    name: '05. Secondary Substation',
    voltage: '66 kV → 11 kV',
    position: [10, 0, 0],
    description: 'Steps down voltage further for local distribution within cities and towns.',
    details: ['Local Distribution Center', 'Feeder Lines', 'Load Balancing']
  },
  {
    id: 'dist-net',
    type: 'distribution',
    name: '06. Distribution Network',
    voltage: '11 kV',
    position: [16, 0, 0],
    description: 'The network of lines and equipment that carries electricity from the substation to individual consumers.',
    details: ['Medium Voltage Lines', 'Overhead & Underground', 'Sectionalizers']
  },
  {
    id: 'consumer-area',
    type: 'consumer',
    name: '07. Consumer End',
    voltage: '11 kV → 230 V',
    position: [24, 0, 0],
    description: 'Final distribution to homes, offices, and small industries at safe usable levels.',
    details: ['Pole-mounted Transformers', 'Service Drops', 'Metering & Billing']
  }
];

const CONNECTIONS: Connection[] = [
  { from: 'gen-1', to: 'sub-stepup', voltage: '11 kV' },
  { from: 'sub-stepup', to: 'trans-tower-1', voltage: '500 kV' },
  { from: 'trans-tower-1', to: 'sub-primary', voltage: '500 kV' },
  { from: 'sub-primary', to: 'sub-secondary', voltage: '66 kV' },
  { from: 'sub-secondary', to: 'dist-net', voltage: '11 kV' },
  { from: 'dist-net', to: 'consumer-area', voltage: '11 kV' }
];

// --- 3D Components ---

const PowerLine = ({ from, to, active }: { from: [number, number, number], to: [number, number, number], active: boolean }) => {
  const points = useMemo(() => [new THREE.Vector3(...from), new THREE.Vector3(...to)], [from, to]);
  const lineRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (lineRef.current && active) {
      const material = lineRef.current.material as THREE.MeshStandardMaterial;
      material.emissiveIntensity = 1 + Math.sin(state.clock.elapsedTime * 4) * 0.5;
    }
  });

  return (
    <group>
      <mesh ref={lineRef}>
        <tubeGeometry args={[new THREE.CatmullRomCurve3(points), 20, 0.05, 8, false]} />
        <meshStandardMaterial 
          color={active ? "#fbbf24" : "#4b5563"} 
          emissive={active ? "#fbbf24" : "#000000"}
          emissiveIntensity={active ? 1 : 0}
        />
      </mesh>
      {/* Flow particles */}
      {active && <FlowParticles from={from} to={to} />}
    </group>
  );
};

const FlowParticles = ({ from, to }: { from: [number, number, number], to: [number, number, number] }) => {
  const count = 5;
  const particles = useRef<THREE.Group>(null);
  
  useFrame((state) => {
    if (particles.current) {
      particles.current.children.forEach((child, i) => {
        const t = (state.clock.elapsedTime * 0.5 + i / count) % 1;
        child.position.lerpVectors(new THREE.Vector3(...from), new THREE.Vector3(...to), t);
      });
    }
  });

  return (
    <group ref={particles}>
      {Array.from({ length: count }).map((_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.1, 8, 8]} />
          <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={2} />
        </mesh>
      ))}
    </group>
  );
};

const TransformerModel = ({ position, color, scale = 1 }: { position: [number, number, number], color: string, scale?: number }) => (
  <group position={position} scale={scale}>
    {/* Main Tank */}
    <mesh position={[0, 0.4, 0]}>
      <boxGeometry args={[1.2, 0.8, 1]} />
      <meshStandardMaterial color={color} metalness={0.8} roughness={0.2} />
    </mesh>
    {/* Cooling Fins */}
    {[...Array(6)].map((_, i) => (
      <mesh key={i} position={[0.65, 0.4, (i * 0.15) - 0.375]}>
        <boxGeometry args={[0.1, 0.6, 0.05]} />
        <meshStandardMaterial color="#374151" />
      </mesh>
    ))}
    {[...Array(6)].map((_, i) => (
      <mesh key={i} position={[-0.65, 0.4, (i * 0.15) - 0.375]}>
        <boxGeometry args={[0.1, 0.6, 0.05]} />
        <meshStandardMaterial color="#374151" />
      </mesh>
    ))}
    {/* Bushings */}
    {[...Array(3)].map((_, i) => (
      <group key={i} position={[(i * 0.3) - 0.3, 0.8, 0.2]}>
        <mesh>
          <cylinderGeometry args={[0.05, 0.05, 0.4, 8]} />
          <meshStandardMaterial color="#9ca3af" />
        </mesh>
        {[...Array(3)].map((_, j) => (
          <mesh key={j} position={[0, (j * 0.08) - 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.1, 0.02, 8, 12]} />
            <meshStandardMaterial color="#4b5563" />
          </mesh>
        ))}
      </group>
    ))}
    {/* Conservator Tank */}
    <mesh position={[0, 1, -0.3]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.2, 0.2, 0.8, 16]} />
      <meshStandardMaterial color={color} />
    </mesh>
  </group>
);

const NodeModel = ({ node, isSelected, onClick, loadFactor }: { node: SystemNode, isSelected: boolean, onClick: () => void, loadFactor: number }) => {
  const meshRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.position.y = Math.sin(state.clock.elapsedTime + node.position[0]) * 0.1;
      const targetScale = hovered ? 1.1 : 1;
      meshRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.1);
    }
  });

  const getColor = () => {
    switch (node.type) {
      case 'generation': return '#ef4444';
      case 'substation': return '#3b82f6';
      case 'transmission': return '#8b5cf6';
      case 'distribution': return '#f59e0b';
      case 'consumer': return '#10b981';
      default: return '#6b7280';
    }
  };

  const activeColor = isSelected ? "#fbbf24" : (hovered ? "#ffffff" : getColor());

  return (
    <group 
      position={node.position} 
      onClick={(e) => { e.stopPropagation(); onClick(); }} 
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
      ref={meshRef}
    >
      <Float speed={2} rotationIntensity={0.5} floatIntensity={0.5}>
        {/* Base Platform */}
        <mesh position={[0, -0.5, 0]}>
          <cylinderGeometry args={[1.5, 1.8, 0.2, 32]} />
          <meshStandardMaterial color={isSelected ? "#1f2937" : "#111827"} metalness={0.5} roughness={0.5} />
        </mesh>

        {/* Status Ring */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.45, 0]}>
          <ringGeometry args={[1.9, 2.0, 64]} />
          <meshBasicMaterial color={getColor()} transparent opacity={hovered ? 0.8 : 0.3} />
        </mesh>

        {/* Main Icon/Shape */}
        {node.type === 'generation' && (
          <group>
            {/* Turbine Hall */}
            <mesh position={[0, 0.4, 0]}>
              <boxGeometry args={[2.5, 1.2, 2]} />
              <meshStandardMaterial color={activeColor} metalness={0.7} roughness={0.3} />
            </mesh>
            {/* Generator Stacks */}
            {[...Array(4)].map((_, i) => (
              <group key={i} position={[(i * 0.5) - 0.75, 1, 0.6]}>
                <mesh position={[0, 0.5, 0]}>
                  <cylinderGeometry args={[0.15, 0.15, 1.5, 16]} />
                  <meshStandardMaterial color="#374151" />
                </mesh>
                {/* Smoke effect placeholder */}
                <mesh position={[0, 1.3, 0]}>
                  <sphereGeometry args={[0.2, 8, 8]} />
                  <meshBasicMaterial color="#ffffff" transparent opacity={0.2} />
                </mesh>
              </group>
            ))}
            {/* Cooling Towers */}
            <group position={[0, 0.5, -1.5]}>
              <mesh position={[-0.6, 0, 0]}>
                <cylinderGeometry args={[0.5, 0.7, 2, 32]} />
                <meshStandardMaterial color="#4b5563" />
              </mesh>
              <mesh position={[0.6, 0, 0]}>
                <cylinderGeometry args={[0.5, 0.7, 2, 32]} />
                <meshStandardMaterial color="#4b5563" />
              </mesh>
            </group>
          </group>
        )}

        {node.type === 'substation' && (
          <group>
            {/* Step-up Substation - High Voltage Yard */}
            {node.id === 'sub-stepup' && (
              <group>
                <TransformerModel position={[0, 0, 0]} color={activeColor} scale={1.2} />
                {/* Gantry Structure */}
                <mesh position={[0, 1.5, 1]}>
                  <boxGeometry args={[3, 0.1, 0.1]} />
                  <meshStandardMaterial color="#4b5563" />
                </mesh>
                <mesh position={[-1.4, 0.75, 1]}>
                  <cylinderGeometry args={[0.05, 0.05, 1.5, 8]} />
                  <meshStandardMaterial color="#4b5563" />
                </mesh>
                <mesh position={[1.4, 0.75, 1]}>
                  <cylinderGeometry args={[0.05, 0.05, 1.5, 8]} />
                  <meshStandardMaterial color="#4b5563" />
                </mesh>
              </group>
            )}
            
            {/* Primary/Secondary Substation */}
            {(node.id === 'sub-primary' || node.id === 'sub-secondary') && (
              <group>
                <TransformerModel position={[-0.6, 0, 0]} color={activeColor} scale={0.9} />
                <TransformerModel position={[0.6, 0, 0]} color={activeColor} scale={0.9} />
                {/* Circuit Breakers */}
                {[...Array(3)].map((_, i) => (
                  <mesh key={i} position={[(i * 0.6) - 0.6, 0.3, 0.8]}>
                    <cylinderGeometry args={[0.1, 0.1, 0.6, 8]} />
                    <meshStandardMaterial color="#1f2937" />
                  </mesh>
                ))}
              </group>
            )}
          </group>
        )}

        {node.type === 'transmission' && (
          <group>
            {/* Lattice Tower Body */}
            <mesh position={[0, 1.8, 0]}>
              <cylinderGeometry args={[0.1, 0.8, 3.5, 4]} />
              <meshStandardMaterial color={activeColor} wireframe />
            </mesh>
            {/* Cross arms with insulators */}
            {[2.2, 3.0, 3.8].map((y, i) => (
              <group key={i} position={[0, y, 0]}>
                <mesh>
                  <boxGeometry args={[3 - i * 0.5, 0.1, 0.1]} />
                  <meshStandardMaterial color={activeColor} />
                </mesh>
                {/* Insulator Strings */}
                {[-1.4 + i * 0.25, 1.4 - i * 0.25].map((x, j) => (
                  <group key={j} position={[x, -0.3, 0]}>
                    <mesh>
                      <cylinderGeometry args={[0.05, 0.05, 0.6, 8]} />
                      <meshStandardMaterial color="#9ca3af" />
                    </mesh>
                    {[...Array(4)].map((_, k) => (
                      <mesh key={k} position={[0, (k * 0.12) - 0.18, 0]} rotation={[Math.PI / 2, 0, 0]}>
                        <torusGeometry args={[0.12, 0.03, 8, 12]} />
                        <meshStandardMaterial color="#4b5563" />
                      </mesh>
                    ))}
                  </group>
                ))}
              </group>
            ))}
          </group>
        )}

        {node.type === 'distribution' && (
          <group>
            {/* Wood/Concrete Pole */}
            <mesh position={[0, 1.5, 0]}>
              <cylinderGeometry args={[0.12, 0.15, 4, 16]} />
              <meshStandardMaterial color="#4b5563" roughness={0.9} />
            </mesh>
            {/* Cross arm */}
            <mesh position={[0, 3.2, 0]}>
              <boxGeometry args={[1.8, 0.15, 0.15]} />
              <meshStandardMaterial color="#374151" />
            </mesh>
            {/* Insulators on cross arm */}
            {[-0.7, 0, 0.7].map((x, i) => (
              <mesh key={i} position={[x, 3.4, 0]}>
                <cylinderGeometry args={[0.06, 0.08, 0.25, 8]} />
                <meshStandardMaterial color="#9ca3af" />
              </mesh>
            ))}
            {/* Pole-mounted Transformer */}
            <group position={[0.3, 2.5, 0]}>
              <mesh>
                <cylinderGeometry args={[0.25, 0.25, 0.6, 16]} />
                <meshStandardMaterial color={activeColor} metalness={0.6} />
              </mesh>
              <mesh position={[0, 0.3, 0]}>
                <cylinderGeometry args={[0.28, 0.28, 0.05, 16]} />
                <meshStandardMaterial color={activeColor} />
              </mesh>
            </group>
          </group>
        )}

        {node.type === 'consumer' && (
          <group>
            {/* Neighborhood Cluster */}
            {([
              { pos: [-1, 0, -0.5], rot: 0 },
              { pos: [1, 0, -0.5], rot: 0 },
              { pos: [0, 0, 0.8], rot: Math.PI / 2 }
            ] as const).map((house, i) => (
              <group key={i} position={house.pos as [number, number, number]} rotation={[0, house.rot, 0]}>
                {/* House Body */}
                <mesh position={[0, 0.4, 0]}>
                  <boxGeometry args={[1, 0.8, 1]} />
                  <meshStandardMaterial color={activeColor} />
                </mesh>
                {/* Roof */}
                <mesh position={[0, 1, 0]} rotation={[0, Math.PI / 4, 0]}>
                  <coneGeometry args={[0.85, 0.6, 4]} />
                  <meshStandardMaterial color="#450a0a" />
                </mesh>
                {/* Chimney */}
                <mesh position={[0.25, 0.9, 0.25]}>
                  <boxGeometry args={[0.15, 0.4, 0.15]} />
                  <meshStandardMaterial color="#450a0a" />
                </mesh>
                {/* Door */}
                <mesh position={[0, 0.3, 0.51]}>
                  <planeGeometry args={[0.3, 0.5]} />
                  <meshStandardMaterial color="#1f2937" />
                </mesh>
              </group>
            ))}
          </group>
        )}

        {/* Selection Ring */}
        {isSelected && (
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.3, 0]}>
            <ringGeometry args={[2.2, 2.4, 64]} />
            <meshBasicMaterial color="#fbbf24" transparent opacity={0.8} side={THREE.DoubleSide} />
          </mesh>
        )}

        {/* Label */}
        <Text
          position={[0, 4.8, 0]}
          fontSize={0.45}
          color="white"
          anchorX="center"
          anchorY="middle"
          font="https://fonts.gstatic.com/s/inter/v12/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiA.woff"
        >
          {node.name}
        </Text>
        <Text
          position={[0, 4.2, 0]}
          fontSize={0.3}
          color="#fbbf24"
          anchorX="center"
          anchorY="middle"
        >
          {node.voltage}
        </Text>
        
        {hovered && !isSelected && (
          <Text
            position={[0, 5.4, 0]}
            fontSize={0.25}
            color="#fbbf24"
            anchorX="center"
            anchorY="middle"
          >
            CLICK TO EXPLORE
          </Text>
        )}
      </Float>
    </group>
  );
};

// --- Main UI Components ---

const InfoPanel = ({ node, onClose }: { node: SystemNode | null, onClose: () => void }) => {
  const getIcon = () => {
    if (!node) return null;
    switch (node.type) {
      case 'generation': return <Factory className="w-6 h-6 text-red-400" />;
      case 'substation': return <Building2 className="w-6 h-6 text-blue-400" />;
      case 'distribution': return <UtilityPole className="w-6 h-6 text-amber-400" />;
      case 'consumer': return <HomeIcon className="w-6 h-6 text-emerald-400" />;
      default: return <Zap className="w-6 h-6 text-zinc-400" />;
    }
  };

  return (
    <AnimatePresence>
      {node && (
        <motion.div
          initial={{ x: 400, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 400, opacity: 0 }}
          className="fixed right-6 top-24 w-80 bg-zinc-900/90 backdrop-blur-md border border-zinc-800 rounded-2xl p-6 shadow-2xl z-50 text-white"
        >
          <div className="flex justify-between items-start mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-zinc-800 rounded-xl border border-zinc-700">
                {getIcon()}
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono mb-1 block">System Stage</span>
                <h2 className="text-2xl font-bold tracking-tight">{node.name}</h2>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="p-2 hover:bg-zinc-800 rounded-full transition-colors"
            >
              <Zap className="w-4 h-4 text-zinc-400" />
            </button>
          </div>

          <div className="space-y-6">
            <div className="bg-zinc-800/50 rounded-xl p-4 border border-zinc-700/50">
              <div className="flex items-center gap-2 mb-2">
                <Activity className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider">Voltage Level</span>
              </div>
              <p className="text-xl font-mono font-bold">{node.voltage}</p>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">Description</h3>
              <p className="text-sm text-zinc-300 leading-relaxed">
                {node.description}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">Technical Specifications</h3>
              <ul className="space-y-2">
                {node.details.map((detail, i) => (
                  <li key={i} className="flex items-center gap-3 text-sm text-zinc-400">
                    <div className="w-1.5 h-1.5 rounded-full bg-zinc-700" />
                    {detail}
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-zinc-800">
              <div className="flex items-center gap-2 text-zinc-500 text-[10px] uppercase tracking-widest">
                <AlertCircle className="w-3 h-3" />
                <span>Operational Status: Nominal</span>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const Header = ({ loadFactor }: { loadFactor: number }) => (
  <header className="fixed top-0 left-0 right-0 p-6 flex justify-between items-center z-50 pointer-events-none">
    <div className="pointer-events-auto">
      <div className="flex items-center gap-3 mb-1">
        <div className="w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center shadow-lg shadow-amber-500/20">
          <Zap className="text-black w-6 h-6 fill-current" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">VoltFlow 3D</h1>
          <p className="text-[10px] text-zinc-500 uppercase tracking-[0.2em] font-mono">Electric Supply Visualization</p>
        </div>
      </div>
    </div>

    <div className="flex gap-4 pointer-events-auto">
      <div className="bg-zinc-900/80 backdrop-blur-md border border-zinc-800 rounded-full px-4 py-2 flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div className={cn("w-2 h-2 rounded-full animate-pulse", loadFactor > 0.9 ? "bg-red-500" : "bg-emerald-500")} />
          <span className="text-xs font-mono text-zinc-400 uppercase tracking-wider">
            {loadFactor > 0.9 ? "GRID CRITICAL" : "GRID STABLE"}
          </span>
        </div>
        <div className="w-px h-4 bg-zinc-800" />
        <div className="text-xs font-mono text-zinc-400">
          LOAD: <span className="text-white">{(loadFactor * 100).toFixed(1)} GW</span>
        </div>
      </div>
    </div>
  </header>
);

const Legend = () => (
  <div className="fixed bottom-6 left-6 bg-zinc-900/80 backdrop-blur-md border border-zinc-800 rounded-2xl p-4 z-50">
    <h3 className="text-[10px] text-zinc-500 uppercase tracking-widest font-mono mb-3">System Legend</h3>
    <div className="space-y-2">
      {[
        { color: 'bg-red-500', label: 'Generation' },
        { color: 'bg-blue-500', label: 'Substation' },
        { color: 'bg-purple-500', label: 'Transmission' },
        { color: 'bg-amber-500', label: 'Distribution' },
        { color: 'bg-emerald-500', label: 'Consumer' },
      ].map((item) => (
        <div key={item.label} className="flex items-center gap-3">
          <div className={cn("w-2 h-2 rounded-full", item.color)} />
          <span className="text-xs text-zinc-400 font-medium">{item.label}</span>
        </div>
      ))}
    </div>
  </div>
);

const GridControl = ({ loadFactor, setLoadFactor }: { loadFactor: number, setLoadFactor: (v: number) => void }) => (
  <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-zinc-900/80 backdrop-blur-md border border-zinc-800 rounded-2xl p-4 z-50 flex items-center gap-6">
    <div className="flex flex-col gap-1">
      <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-mono">Grid Load Simulator</span>
      <div className="flex items-center gap-4">
        <input 
          type="range" 
          min="0.1" 
          max="1.2" 
          step="0.01" 
          value={loadFactor} 
          onChange={(e) => setLoadFactor(parseFloat(e.target.value))}
          className="w-48 h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
        />
        <span className={cn("text-xs font-mono w-12 text-right", loadFactor > 0.9 ? "text-red-500" : "text-white")}>
          {(loadFactor * 100).toFixed(0)}%
        </span>
      </div>
    </div>
    <div className="w-px h-8 bg-zinc-800" />
    <button 
      onClick={() => setLoadFactor(0.84)}
      className="text-[10px] text-zinc-400 hover:text-white uppercase tracking-widest font-mono transition-colors"
    >
      Reset Load
    </button>
  </div>
);

const SchematicDiagram = ({ onSelect, selectedId }: { onSelect: (id: string) => void, selectedId: string | null }) => {
  const stages = [
    { id: 'gen-1', label: 'Gen', icon: Factory, color: 'text-red-400', step: '01' },
    { id: 'sub-stepup', label: 'Step-up', icon: Building2, color: 'text-blue-400', step: '02' },
    { id: 'trans-tower-1', label: 'Grid', icon: Zap, color: 'text-purple-400', step: '03' },
    { id: 'sub-primary', label: 'Primary', icon: Building2, color: 'text-blue-400', step: '04' },
    { id: 'sub-secondary', label: 'Secondary', icon: Building2, color: 'text-blue-400', step: '05' },
    { id: 'dist-net', label: 'Dist', icon: UtilityPole, color: 'text-amber-400', step: '06' },
    { id: 'consumer-area', label: 'End', icon: HomeIcon, color: 'text-emerald-400', step: '07' },
  ];

  return (
    <div className="fixed bottom-28 left-1/2 -translate-x-1/2 bg-zinc-950/80 backdrop-blur-2xl border border-zinc-800 rounded-[2rem] p-4 z-50 flex items-center gap-2 shadow-[0_0_50px_rgba(0,0,0,0.5)]">
      <div className="flex flex-col items-center px-4 border-r border-zinc-800 mr-2">
        <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-widest">Supply</span>
        <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-widest">Chain</span>
      </div>
      {stages.map((stage, idx) => (
        <React.Fragment key={stage.id}>
          <button
            onClick={() => onSelect(stage.id)}
            className={cn(
              "flex flex-col items-center gap-2 p-3 rounded-2xl transition-all duration-500 group min-w-[70px] relative overflow-hidden",
              selectedId === stage.id 
                ? "bg-zinc-800 ring-1 ring-zinc-600 shadow-[inset_0_0_20px_rgba(0,0,0,0.4)]" 
                : "hover:bg-zinc-900/80"
            )}
          >
            <span className={cn(
              "text-[8px] font-mono absolute top-1 left-2 transition-opacity",
              selectedId === stage.id ? "opacity-100 text-zinc-400" : "opacity-30 text-zinc-600"
            )}>
              {stage.step}
            </span>
            <div className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-500 group-hover:scale-110",
              selectedId === stage.id ? "bg-zinc-950 shadow-lg" : "bg-zinc-900 shadow-inner"
            )}>
              <stage.icon className={cn("w-5 h-5 transition-colors duration-500", selectedId === stage.id ? stage.color : "text-zinc-600")} />
            </div>
            <span className={cn(
              "text-[10px] font-bold uppercase tracking-tight transition-colors duration-500",
              selectedId === stage.id ? "text-white" : "text-zinc-500"
            )}>
              {stage.label}
            </span>
          </button>
          {idx < stages.length - 1 && (
            <div className="flex items-center px-1">
              <div className="w-4 h-[1px] bg-zinc-800 relative">
                <div className={cn(
                  "absolute right-0 -top-[2px] w-1 h-1 border-t border-r border-zinc-700 rotate-45 transition-colors",
                  selectedId === stage.id || selectedId === stages[idx+1].id ? "border-zinc-400" : ""
                )} />
              </div>
            </div>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

const QuickAccess = ({ onSelect, selectedId }: { onSelect: (id: string) => void, selectedId: string | null }) => {
  const items = [
    { id: 'gen-1', icon: Factory, label: 'Gen', color: 'text-red-400' },
    { id: 'sub-stepup', icon: Building2, label: 'Step-up', color: 'text-blue-400' },
    { id: 'trans-tower-1', icon: Zap, label: 'Grid', color: 'text-purple-400' },
    { id: 'sub-primary', icon: Building2, label: 'Primary', color: 'text-blue-400' },
    { id: 'sub-secondary', icon: Building2, label: 'Secondary', color: 'text-blue-400' },
    { id: 'dist-net', icon: UtilityPole, label: 'Dist', color: 'text-amber-400' },
    { id: 'consumer-area', icon: HomeIcon, label: 'End', color: 'text-emerald-400' },
  ];

  return (
    <div className="fixed top-24 left-6 flex flex-col gap-2 z-50">
      <h3 className="text-[10px] text-zinc-500 uppercase tracking-widest font-mono ml-2 mb-1">System Modules</h3>
      {items.map((item) => (
        <button
          key={item.id}
          onClick={() => onSelect(item.id)}
          className={cn(
            "group flex items-center gap-3 p-2 rounded-xl border transition-all duration-300 w-40",
            selectedId === item.id 
              ? "bg-zinc-800 border-zinc-600 shadow-lg shadow-black/20 translate-x-2" 
              : "bg-zinc-900/50 border-zinc-800 hover:bg-zinc-800/80 hover:border-zinc-700 hover:translate-x-1"
          )}
        >
          <div className={cn("p-1.5 rounded-lg bg-zinc-950 border border-zinc-800 group-hover:scale-110 transition-transform", item.color)}>
            <item.icon className="w-4 h-4" />
          </div>
          <span className={cn(
            "text-[11px] font-bold uppercase tracking-tight transition-colors",
            selectedId === item.id ? "text-white" : "text-zinc-500 group-hover:text-zinc-300"
          )}>
            {item.label}
          </span>
        </button>
      ))}
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [loadFactor, setLoadFactor] = useState(0.84);
  const selectedNode = NODES.find(n => n.id === selectedNodeId) || null;

  return (
    <div className="w-full h-screen bg-[#050505] overflow-hidden font-sans selection:bg-amber-500/30">
      <Header loadFactor={loadFactor} />
      <Legend />
      <QuickAccess onSelect={setSelectedNodeId} selectedId={selectedNodeId} />
      <SchematicDiagram onSelect={setSelectedNodeId} selectedId={selectedNodeId} />
      <GridControl loadFactor={loadFactor} setLoadFactor={setLoadFactor} />
      <InfoPanel node={selectedNode} onClose={() => setSelectedNodeId(null)} />

      {/* Instructions */}
      <div className="fixed bottom-6 right-6 text-right z-40 pointer-events-none">
        <p className="text-[10px] text-zinc-600 uppercase tracking-widest font-mono mb-1">Navigation</p>
        <p className="text-xs text-zinc-400">Left Click to Select • Right Click to Rotate • Scroll to Zoom</p>
      </div>

      <Canvas shadows dpr={[1, 2]}>
        <PerspectiveCamera makeDefault position={[0, 12, 35]} fov={45} />
        <OrbitControls 
          enablePan={true} 
          maxPolarAngle={Math.PI / 2.1} 
          minDistance={10} 
          maxDistance={60}
          makeDefault
        />
        
        {/* Lighting & Environment */}
        <Sky sunPosition={[100, 20, 100]} />
        <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />
        <ambientLight intensity={0.3} />
        <pointLight position={[10, 10, 10]} intensity={1.5} castShadow />
        <spotLight position={[-10, 20, 10]} angle={0.15} penumbra={1} intensity={2} castShadow />
        <Environment preset="city" />

        {/* Ground */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, 0]} receiveShadow>
          <planeGeometry args={[120, 120]} />
          <meshStandardMaterial color="#080808" roughness={0.9} metalness={0.1} />
        </mesh>
        <gridHelper args={[120, 60, "#1a1a1a", "#0a0a0a"]} position={[0, -0.55, 0]} />
        <ContactShadows position={[0, -0.5, 0]} opacity={0.6} scale={50} blur={2.5} far={4.5} />

        {/* System Nodes */}
        {NODES.map((node) => (
          <NodeModel 
            key={node.id} 
            node={node} 
            isSelected={selectedNodeId === node.id}
            onClick={() => setSelectedNodeId(node.id)}
            loadFactor={loadFactor}
          />
        ))}

        {/* Connections */}
        {CONNECTIONS.map((conn, idx) => {
          const fromNode = NODES.find(n => n.id === conn.from);
          const toNode = NODES.find(n => n.id === conn.to);
          if (!fromNode || !toNode) return null;
          
          return (
            <PowerLine 
              key={idx} 
              from={fromNode.position} 
              to={toNode.position} 
              active={loadFactor > 0.1}
            />
          );
        })}
      </Canvas>

      {/* Background Glow */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-amber-500/5 blur-[150px] rounded-full" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-blue-500/5 blur-[150px] rounded-full" />
      </div>
    </div>
  );
}
