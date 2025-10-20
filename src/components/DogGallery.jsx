import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { debounce } from 'lodash';
import { useSearchParams } from 'react-router-dom';

// Error Boundary Component
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-red-50">
          <div className="text-center p-8">
            <div className="text-6xl mb-4">😵</div>
            <h2 className="text-2xl font-bold text-gray-800 mb-4">Something went wrong</h2>
            <p className="text-gray-600 mb-6">We're working on fixing this issue.</p>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              className="bg-red-500 hover:bg-red-600 text-white px-6 py-3 rounded-lg transition-colors"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Loading Skeleton Component
const DogCardSkeleton = () => (
  <div className="bg-white rounded-2xl shadow-lg overflow-hidden animate-pulse">
    <div className="w-full h-64 bg-gray-300"></div>
    <div className="p-4 space-y-3">
      <div className="h-4 bg-gray-300 rounded w-3/4"></div>
      <div className="h-3 bg-gray-300 rounded w-1/2"></div>
      <div className="h-3 bg-gray-300 rounded w-2/3"></div>
    </div>
  </div>
);

// Main Component with useSearchParams
const DogGallery = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [dogs, setDogs] = useState([]);
  const [allDogs, setAllDogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [breedList, setBreedList] = useState([]);

  // Get initial state from URL params
  const searchTerm = searchParams.get('search') || '';
  const selectedBreed = searchParams.get('breed') || 'all';
  const viewMode = searchParams.get('view') || 'grid';

  // Extract breed information from image URL
  const extractBreedInfo = useCallback((imageUrl) => {
    try {
      const urlParts = imageUrl.split('/');
      const breedIndex = urlParts.indexOf('breeds');
      if (breedIndex !== -1 && urlParts[breedIndex + 1]) {
        const breedWithSub = urlParts[breedIndex + 1];
        const [mainBreed, subBreed] = breedWithSub.split('-');
        
        return {
          breed: mainBreed,
          subBreed: subBreed || null,
          fullBreed: subBreed ? `${subBreed} ${mainBreed}` : mainBreed,
          displayName: subBreed 
            ? `${subBreed.charAt(0).toUpperCase() + subBreed.slice(1)} ${mainBreed.charAt(0).toUpperCase() + mainBreed.slice(1)}`
            : mainBreed.charAt(0).toUpperCase() + mainBreed.slice(1)
        };
      }
    } catch (err) {
      console.error('Error parsing breed info:', err);
    }
    
    return {
      breed: 'unknown',
      subBreed: null,
      fullBreed: 'unknown',
      displayName: 'Mixed Breed'
    };
  }, []);

  // Fetch single dog image with breed info
  const fetchDog = useCallback(async () => {
    try {
      const response = await axios.get('https://dog.ceo/api/breeds/image/random');
      const imageUrl = response.data.message;
      const breedInfo = extractBreedInfo(imageUrl);
      
      return {
        imageUrl,
        ...breedInfo,
        id: Math.random().toString(36).substr(2, 9)
      };
    } catch (err) {
      throw new Error('Failed to fetch dog image: ' + err.message);
    }
  }, [extractBreedInfo]);

  // Fetch all available breeds
  const fetchBreeds = useCallback(async () => {
    try {
      const response = await axios.get('https://dog.ceo/api/breeds/list/all');
      const breeds = Object.keys(response.data.message);
      setBreedList(breeds);
    } catch (err) {
      console.error('Failed to fetch breeds:', err);
    }
  }, []);

  // Fetch multiple dogs at once
  const fetchDogs = useCallback(async (count = 8, append = false) => {
    try {
      if (!append) setLoading(true);
      else setLoadingMore(true);

      const dogPromises = Array.from({ length: count }, () => fetchDog());
      const newDogs = await Promise.all(dogPromises);
      
      if (append) {
        setAllDogs(prevDogs => [...prevDogs, ...newDogs]);
      } else {
        setAllDogs(newDogs);
      }
      
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [fetchDog]);

  // Update URL params
  const updateSearchParams = useCallback((updates) => {
    const newParams = new URLSearchParams(searchParams);
    
    Object.entries(updates).forEach(([key, value]) => {
      if (value === '' || value === 'all' || value === 'grid') {
        newParams.delete(key);
      } else {
        newParams.set(key, value);
      }
    });
    
    setSearchParams(newParams, { replace: true });
  }, [searchParams, setSearchParams]);

  // Handle search input change
  const handleSearchChange = (event) => {
    const value = event.target.value;
    updateSearchParams({ search: value });
  };

  // Handle breed filter change
  const handleBreedChange = (event) => {
    const value = event.target.value;
    updateSearchParams({ breed: value });
  };

  // Handle view mode change
  const handleViewModeChange = (mode) => {
    updateSearchParams({ view: mode });
  };

  // Clear all filters
  const clearFilters = useCallback(() => {
    updateSearchParams({ search: '', breed: 'all' });
  }, [updateSearchParams]);

  // Load more dogs function
  const loadMoreDogs = useCallback(() => {
    if (!loadingMore && !searchTerm && selectedBreed === 'all') {
      fetchDogs(4, true);
    }
  }, [loadingMore, searchTerm, selectedBreed, fetchDogs]);

  // Infinite scroll handler
  const handleScroll = useCallback(() => {
    if (loadingMore || searchTerm || selectedBreed !== 'all') return;

    const { scrollTop, scrollHeight, clientHeight } = document.documentElement;
    if (scrollTop + clientHeight >= scrollHeight - 100) {
      loadMoreDogs();
    }
  }, [loadingMore, searchTerm, selectedBreed, loadMoreDogs]);

  // Debounced search function
  const debouncedSearch = useMemo(
    () => debounce((term, breed) => {
      let filtered = allDogs;
      
      if (term) {
        filtered = filtered.filter(dog => 
          dog.displayName.toLowerCase().includes(term.toLowerCase()) ||
          dog.breed.toLowerCase().includes(term.toLowerCase()) ||
          (dog.subBreed && dog.subBreed.toLowerCase().includes(term.toLowerCase()))
        );
      }
      
      if (breed !== 'all') {
        filtered = filtered.filter(dog => dog.breed === breed);
      }
      
      setDogs(filtered);
    }, 300),
    [allDogs]
  );

  // Fetch initial data
  useEffect(() => {
    const initializeData = async () => {
      await fetchBreeds();
      await fetchDogs(8, false);
    };
    initializeData();
  }, [fetchBreeds, fetchDogs]);

  // Update displayed dogs when allDogs or URL params change
  useEffect(() => {
    setDogs(allDogs);
    debouncedSearch(searchTerm, selectedBreed);
  }, [allDogs, searchTerm, selectedBreed, debouncedSearch]);

  // Add scroll listener for infinite scroll
  useEffect(() => {
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  // Cleanup
  useEffect(() => {
    return () => {
      debouncedSearch.cancel();
    };
  }, [debouncedSearch]);

  // Circular spinner
  const CircularSpinner = ({ size = 'medium' }) => {
    const sizeClasses = {
      small: 'w-6 h-6',
      medium: 'w-12 h-12',
      large: 'w-16 h-16'
    };

    return (
      <div className={`${sizeClasses[size]} border-4 border-dotted border-blue-500 rounded-full animate-spin`}></div>
    );
  };

  // Stats
  const filteredCount = dogs.length;
  const totalCount = allDogs.length;
  const hasFilters = searchTerm || selectedBreed !== 'all';

  if (error) {
    throw new Error(error);
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8 px-4">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-5xl font-bold text-gray-800 mb-4">
              🐶 Advanced Dog Gallery
            </h1>
            <p className="text-lg text-gray-600">
              Shareable URLs • Infinite Scroll • Multiple View Modes
            </p>
          </div>

          {/* Controls Section */}
          <div className="bg-white rounded-2xl shadow-lg p-6 mb-8">
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-end">
              {/* Search Input */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  🔍 Search Dogs
                </label>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={handleSearchChange}
                  placeholder="Search by breed name..."
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                />
              </div>

              {/* Breed Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  🏷️ Filter by Breed
                </label>
                <select
                  value={selectedBreed}
                  onChange={handleBreedChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                >
                  <option value="all">All Breeds</option>
                  {breedList.map(breed => (
                    <option key={breed} value={breed}>
                      {breed.charAt(0).toUpperCase() + breed.slice(1)}
                    </option>
                  ))}
                </select>
              </div>

              {/* View Mode Toggle */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  👀 View Mode
                </label>
                <div className="flex border border-gray-300 rounded-lg overflow-hidden">
                  <button
                    onClick={() => handleViewModeChange('grid')}
                    className={`flex-1 px-4 py-3 transition-colors ${
                      viewMode === 'grid' 
                        ? 'bg-blue-500 text-white' 
                        : 'bg-gray-100 hover:bg-gray-200'
                    }`}
                  >
                    Grid
                  </button>
                  <button
                    onClick={() => handleViewModeChange('list')}
                    className={`flex-1 px-4 py-3 transition-colors ${
                      viewMode === 'list' 
                        ? 'bg-blue-500 text-white' 
                        : 'bg-gray-100 hover:bg-gray-200'
                    }`}
                  >
                    List
                  </button>
                </div>
              </div>

              {/* Stats and Actions */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">
                    {filteredCount} / {totalCount}
                  </span>
                  {hasFilters && (
                    <button
                      onClick={clearFilters}
                      className="text-sm text-blue-600 hover:text-blue-800 transition-colors"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
                <button
                  onClick={() => {
                    const url = window.location.href;
                    navigator.clipboard.writeText(url);
                    alert('URL copied to clipboard!');
                  }}
                  className="w-full bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-lg transition-colors text-sm"
                >
                  📋 Copy URL
                </button>
              </div>
            </div>
          </div>

          {/* Loading State */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <DogCardSkeleton key={i} />
              ))}
            </div>
          ) : (
            <>
              {/* Content */}
              {dogs.length > 0 ? (
                <>
                  {/* Grid View */}
                  {viewMode === 'grid' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-12">
                      {dogs.map((dog) => (
                        <div 
                          key={dog.id}
                          className="bg-white rounded-2xl shadow-lg overflow-hidden transform transition-all duration-300 hover:scale-105 hover:shadow-2xl border border-gray-200"
                        >
                          <div className="relative overflow-hidden">
                            <img 
                              src={dog.imageUrl} 
                              alt={`${dog.displayName} dog`}
                              className="w-full h-64 object-cover transition-transform duration-500 hover:scale-110"
                              loading="lazy"
                            />
                            <div className="absolute top-3 right-3 bg-white bg-opacity-90 rounded-full px-3 py-1">
                              <span className="text-sm font-bold text-gray-700">
                                {dog.breed.slice(0, 3)}
                              </span>
                            </div>
                          </div>
                          
                          <div className="p-4">
                            <h3 className="font-bold text-gray-800 text-lg mb-2">
                              {dog.displayName}
                            </h3>
                            <div className="space-y-1 text-sm text-gray-600">
                              <p>🏷️ Breed: {dog.breed}</p>
                              {dog.subBreed && <p>🔹 Type: {dog.subBreed}</p>}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* List View */}
                  {viewMode === 'list' && (
                    <div className="space-y-4 mb-12">
                      {dogs.map((dog) => (
                        <div 
                          key={dog.id}
                          className="bg-white rounded-2xl shadow-lg overflow-hidden transform transition-all duration-300 hover:scale-[1.02] border border-gray-200"
                        >
                          <div className="flex flex-col md:flex-row">
                            <div className="md:w-48 flex-shrink-0">
                              <img 
                                src={dog.imageUrl} 
                                alt={`${dog.displayName} dog`}
                                className="w-full h-48 md:h-full object-cover"
                                loading="lazy"
                              />
                            </div>
                            <div className="p-6 flex-1">
                              <h3 className="font-bold text-gray-800 text-xl mb-3">
                                {dog.displayName}
                              </h3>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
                                <p>🏷️ Breed: {dog.breed}</p>
                                {dog.subBreed && <p>🔹 Sub-breed: {dog.subBreed}</p>}
                                <p>🌐 Full Name: {dog.fullBreed}</p>
                                <p>🆔 ID: {dog.id.slice(0, 8)}</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Load More Button */}
                  {!hasFilters && (
                    <div className="text-center mb-12">
                      <button 
                        onClick={loadMoreDogs}
                        disabled={loadingMore}
                        className={`
                          inline-flex items-center gap-3 px-8 py-4 rounded-full font-bold text-lg
                          transition-all duration-300 transform hover:scale-105
                          ${loadingMore 
                            ? 'bg-gray-400 cursor-not-allowed' 
                            : 'bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 shadow-lg hover:shadow-xl'
                          }
                          text-white
                        `}
                      >
                        {loadingMore ? (
                          <>
                            <CircularSpinner size="small" />
                            <span>Loading ...</span>
                          </>
                        ) : (
                          <span>Load More Dogs</span>
                        )}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                /* No Results */
                <div className="text-center py-12 bg-white rounded-2xl shadow-lg">
                  <div className="text-6xl mb-4">🐕</div>
                  <h3 className="text-xl font-bold text-gray-700 mb-2">No dogs found</h3>
                  <p className="text-gray-600 mb-4">
                    Try adjusting your search terms or filters
                  </p>
                  <button
                    onClick={clearFilters}
                    className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-3 rounded-lg transition-colors"
                  >
                    Clear Filters
                  </button>
                </div>
              )}
            </>
          )}

          {/* Footer Stats */}
          <div className="bg-white rounded-2xl shadow-lg p-6 text-center">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div>
                <div className="text-2xl mb-2">📊</div>
                <h4 className="font-bold text-gray-800">Total Loaded</h4>
                <p className="text-gray-600">{totalCount} dogs</p>
              </div>
              <div>
                <div className="text-2xl mb-2">🔍</div>
                <h4 className="font-bold text-gray-800">Showing</h4>
                <p className="text-gray-600">{filteredCount} dogs</p>
              </div>
              <div>
                <div className="text-2xl mb-2">🏷️</div>
                <h4 className="font-bold text-gray-800">Breeds</h4>
                <p className="text-gray-600">{breedList.length} breeds</p>
              </div>
              <div>
                <div className="text-2xl mb-2">👁️</div>
                <h4 className="font-bold text-gray-800">View Mode</h4>
                <p className="text-gray-600 capitalize">{viewMode}</p>
              </div>
            </div>
          </div>

          {/* Refresh Button */}
          <div className="text-center mt-8">
            <button 
              onClick={() => fetchDogs(8, false)}
              className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-3 rounded-lg transition-colors font-semibold shadow-md hover:shadow-lg"
            >
              🔄 Refresh All Dogs
            </button>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  );
};

export default DogGallery;

