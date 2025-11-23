import React from 'react';
import { HashRouter as Router, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import CountyDetail from './pages/CountyDetail';
import Comparison from './pages/Comparison';
import Exploration from './pages/Exploration';
import About from './pages/About';

const App: React.FC = () => {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="county/:countyName" element={<CountyDetail />} />
          <Route path="compare" element={<Comparison />} />
          <Route path="explore" element={<Exploration />} />
          <Route path="about" element={<About />} />
        </Route>
      </Routes>
    </Router>
  );
};

export default App;
