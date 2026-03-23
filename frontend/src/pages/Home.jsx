import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

const Home = () => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-purple-900">
      {/* Navigation Header */}
      <nav className={`fixed w-full top-0 z-50 transition-all duration-300 ${
        scrolled ? 'bg-slate-900/95 backdrop-blur-sm shadow-lg' : 'bg-transparent'
      }`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-2">
            <span className="text-2xl">🏥</span>
            <span className="text-white font-bold text-lg sm:text-xl">HealthHub</span>
          </div>
          <div className="hidden md:flex space-x-8">
            <a href="#features" className="text-gray-300 hover:text-white transition">Features</a>
            <a href="#services" className="text-gray-300 hover:text-white transition">Services</a>
            <a href="#cta" className="text-gray-300 hover:text-white transition">Contact</a>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="min-h-screen flex items-center justify-center px-4 sm:px-6 lg:px-8 pt-20 pb-8">
        <div className="max-w-6xl mx-auto text-center w-full">
          {/* Animated Background Elements */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute top-20 left-10 w-72 h-72 bg-blue-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-pulse"></div>
            <div className="absolute top-40 right-10 w-72 h-72 bg-purple-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-pulse delay-2000"></div>
            <div className="absolute bottom-20 left-1/2 w-72 h-72 bg-pink-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-pulse delay-4000"></div>
          </div>

          {/* Hero Content */}
          <div className="relative z-10">
            <div className="mb-6 sm:mb-8">
              <span className="inline-block bg-gradient-to-r from-blue-400 to-purple-400 text-transparent bg-clip-text text-sm sm:text-base font-semibold px-4 py-2 rounded-full border border-blue-400/30 backdrop-blur-sm">
                ✨ Welcome to Smart Healthcare
              </span>
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-white mb-4 sm:mb-6 leading-tight tracking-tight">
              Your Health, <br className="hidden sm:block" />
              <span className="bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 text-transparent bg-clip-text">
                Our Priority
              </span>
            </h1>

            <p className="text-base sm:text-lg md:text-xl text-gray-300 mb-8 sm:mb-10 max-w-3xl mx-auto leading-relaxed px-2">
              Revolutionizing healthcare with intelligent management, seamless appointments, and comprehensive patient care. Experience the future of healthcare management today.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center mb-12 sm:mb-16">
              <Link
                to="/login"
                className="inline-block bg-gradient-to-r from-blue-500 to-purple-500 text-white px-6 sm:px-8 py-3 sm:py-4 rounded-lg font-semibold hover:from-blue-600 hover:to-purple-600 transition duration-300 shadow-lg hover:shadow-2xl transform hover:-translate-y-1 text-center"
              >
                Login Now
              </Link>
              <Link
                to="/register"
                className="inline-block bg-transparent border-2 border-blue-400 text-blue-400 px-6 sm:px-8 py-3 sm:py-4 rounded-lg font-semibold hover:bg-blue-400 hover:text-slate-900 transition duration-300 hover:shadow-lg transform hover:-translate-y-1 text-center"
              >
                Get Started
              </Link>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 max-w-3xl mx-auto mt-12 sm:mt-16">
              <div className="bg-white/10 backdrop-blur-md rounded-lg p-4 sm:p-6 border border-white/20 hover:border-blue-400/50 transition">
                <p className="text-2xl sm:text-3xl font-bold text-blue-400">50K+</p>
                <p className="text-gray-400 text-sm sm:text-base mt-1">Active Patients</p>
              </div>
              <div className="bg-white/10 backdrop-blur-md rounded-lg p-4 sm:p-6 border border-white/20 hover:border-purple-400/50 transition">
                <p className="text-2xl sm:text-3xl font-bold text-purple-400">500+</p>
                <p className="text-gray-400 text-sm sm:text-base mt-1">Expert Doctors</p>
              </div>
              <div className="bg-white/10 backdrop-blur-md rounded-lg p-4 sm:p-6 border border-white/20 hover:border-pink-400/50 transition">
                <p className="text-2xl sm:text-3xl font-bold text-pink-400">100%</p>
                <p className="text-gray-400 text-sm sm:text-base mt-1">Secure & HIPAA</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-16 sm:py-20 md:py-24 px-4 sm:px-6 lg:px-8 bg-black/30 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-center text-white mb-12 sm:mb-16">
            Powerful Features
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {/* Feature 1 */}
            <div className="group relative bg-gradient-to-br from-blue-500/10 to-purple-500/10 border border-blue-400/30 rounded-xl p-6 sm:p-8 hover:border-blue-400/60 transition duration-300 transform hover:scale-105">
              <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-transparent rounded-xl opacity-0 group-hover:opacity-100 transition duration-300"></div>
              <div className="relative z-10">
                <div className="text-4xl mb-4">👥</div>
                <h3 className="text-xl sm:text-2xl font-semibold text-white mb-2">Patient Management</h3>
                <p className="text-gray-400 text-sm sm:text-base">Comprehensive patient records, medical history tracking, and health data management in one secure platform.</p>
              </div>
            </div>

            {/* Feature 2 */}
            <div className="group relative bg-gradient-to-br from-purple-500/10 to-pink-500/10 border border-purple-400/30 rounded-xl p-6 sm:p-8 hover:border-purple-400/60 transition duration-300 transform hover:scale-105">
              <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-transparent rounded-xl opacity-0 group-hover:opacity-100 transition duration-300"></div>
              <div className="relative z-10">
                <div className="text-4xl mb-4">📅</div>
                <h3 className="text-xl sm:text-2xl font-semibold text-white mb-2">Smart Scheduling</h3>
                <p className="text-gray-400 text-sm sm:text-base">Easy appointment booking, automated reminders, and intelligent scheduling for both doctors and patients.</p>
              </div>
            </div>

            {/* Feature 3 */}
            <div className="group relative bg-gradient-to-br from-pink-500/10 to-blue-500/10 border border-pink-400/30 rounded-xl p-6 sm:p-8 hover:border-pink-400/60 transition duration-300 transform hover:scale-105">
              <div className="absolute inset-0 bg-gradient-to-br from-pink-500/5 to-transparent rounded-xl opacity-0 group-hover:opacity-100 transition duration-300"></div>
              <div className="relative z-10">
                <div className="text-4xl mb-4">👨‍⚕️</div>
                <h3 className="text-xl sm:text-2xl font-semibold text-white mb-2">Doctor Portal</h3>
                <p className="text-gray-400 text-sm sm:text-base">Streamlined tools for healthcare professionals to manage patients, prescriptions, and medical records efficiently.</p>
              </div>
            </div>

            {/* Feature 4 */}
            <div className="group relative bg-gradient-to-br from-indigo-500/10 to-blue-500/10 border border-indigo-400/30 rounded-xl p-6 sm:p-8 hover:border-indigo-400/60 transition duration-300 transform hover:scale-105">
              <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 to-transparent rounded-xl opacity-0 group-hover:opacity-100 transition duration-300"></div>
              <div className="relative z-10">
                <div className="text-4xl mb-4">💊</div>
                <h3 className="text-xl sm:text-2xl font-semibold text-white mb-2">Prescription Management</h3>
                <p className="text-gray-400 text-sm sm:text-base">Digital prescriptions, medication tracking, and pharmacy integration for seamless patient care.</p>
              </div>
            </div>

            {/* Feature 5 */}
            <div className="group relative bg-gradient-to-br from-cyan-500/10 to-purple-500/10 border border-cyan-400/30 rounded-xl p-6 sm:p-8 hover:border-cyan-400/60 transition duration-300 transform hover:scale-105">
              <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/5 to-transparent rounded-xl opacity-0 group-hover:opacity-100 transition duration-300"></div>
              <div className="relative z-10">
                <div className="text-4xl mb-4">💰</div>
                <h3 className="text-xl sm:text-2xl font-semibold text-white mb-2">Billing System</h3>
                <p className="text-gray-400 text-sm sm:text-base">Transparent billing, insurance integration, and secure payment processing for peace of mind.</p>
              </div>
            </div>

            {/* Feature 6 */}
            <div className="group relative bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border border-emerald-400/30 rounded-xl p-6 sm:p-8 hover:border-emerald-400/60 transition duration-300 transform hover:scale-105">
              <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-transparent rounded-xl opacity-0 group-hover:opacity-100 transition duration-300"></div>
              <div className="relative z-10">
                <div className="text-4xl mb-4">📊</div>
                <h3 className="text-xl sm:text-2xl font-semibold text-white mb-2">Advanced Analytics</h3>
                <p className="text-gray-400 text-sm sm:text-base">Real-time reports, health insights, and data-driven decision making for better patient outcomes.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section id="cta" className="py-16 sm:py-20 md:py-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-6 sm:mb-8">
            Ready to Transform Your Healthcare?
          </h2>
          <p className="text-gray-400 text-lg sm:text-xl mb-8 sm:mb-10">
            Join thousands of healthcare professionals and patients using our platform daily.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
            <Link
              to="/login"
              className="inline-block bg-gradient-to-r from-blue-500 to-purple-500 text-white px-8 sm:px-10 py-3 sm:py-4 rounded-lg font-semibold hover:from-blue-600 hover:to-purple-600 transition duration-300 shadow-lg hover:shadow-2xl transform hover:-translate-y-1"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="inline-block bg-white/10 border border-white/30 text-white px-8 sm:px-10 py-3 sm:py-4 rounded-lg font-semibold hover:bg-white/20 transition duration-300 transform hover:-translate-y-1"
            >
              Create Account
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-black/50 backdrop-blur-sm py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 mb-8">
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <span className="text-2xl">🏥</span>
                <span className="text-white font-bold">HealthHub</span>
              </div>
              <p className="text-gray-400 text-sm">Smart Healthcare Management System</p>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Quick Links</h4>
              <ul className="space-y-2 text-gray-400 text-sm">
                <li><a href="#features" className="hover:text-white transition">Features</a></li>
                <li><a href="#services" className="hover:text-white transition">Services</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Support</h4>
              <ul className="space-y-2 text-gray-400 text-sm">
                <li><a href="#cta" className="hover:text-white transition">Help Center</a></li>
                <li><a href="#cta" className="hover:text-white transition">Contact Us</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-white/10 pt-8 text-center text-gray-400 text-sm">
            <p>&copy; 2026 HealthHub. All rights reserved. | HIPAA Compliant & Secure</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Home;
