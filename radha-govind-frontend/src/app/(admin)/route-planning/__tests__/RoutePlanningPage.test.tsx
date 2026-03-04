import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));

// Mock global google object
const mockRoute = jest.fn();
const mockGeocode = jest.fn();
const mockNearbySearch = jest.fn();

(global as any).google = {
    maps: {
        DirectionsService: jest.fn(() => ({
            route: mockRoute,
        })),
        Geocoder: jest.fn(() => ({
            geocode: mockGeocode,
        })),
        places: {
            PlacesService: jest.fn(() => ({
                nearbySearch: mockNearbySearch,
            })),
            PlacesServiceStatus: { OK: 'OK' },
        },
        TravelMode: { DRIVING: 'DRIVING' },
        LatLng: jest.fn((lat, lng) => ({ lat, lng })),
    },
};

// Flexible mockGeocode to handle both callback and promise patterns
mockGeocode.mockImplementation((req, cb) => {
    const results = [{
        geometry: { location: { lat: () => 21, lng: () => 79 } },
        address_components: [],
        formatted_address: 'Mock Address'
    }];
    const status = 'OK';
    if (cb) {
        cb(results, status);
        return;
    }
    return Promise.resolve({ results, status });
});

// Mock crypto.randomUUID
if (!global.crypto) {
    (global as any).crypto = {
        randomUUID: () => 'test-uuid-' + Math.random(),
    };
}

// Mock components
jest.mock('@react-google-maps/api', () => ({
    GoogleMap: ({ children, onLoad, onUnmount }: any) => {
        React.useEffect(() => {
            if (onLoad) onLoad({ setZoom: jest.fn(), setCenter: jest.fn() });
            return () => { if (onUnmount) onUnmount(); };
        }, [onLoad, onUnmount]);
        return <div data-testid="google-map">{children}</div>;
    },
    useJsApiLoader: () => ({ isLoaded: true }),
    Autocomplete: ({ children }: any) => <div>{children}</div>,
    DirectionsRenderer: () => <div data-testid="directions-renderer" />,
    Marker: ({ position, title, onClick }: any) => (
        <div data-testid="marker" onClick={onClick} title={title}>
            Marker at {position?.lat}, {position?.lng}
        </div>
    ),
    InfoWindow: ({ children, position, onCloseClick }: any) => (
        <div data-testid="info-window">
            <button aria-label="Close" onClick={onCloseClick}>x</button>
            {children}
        </div>
    ),
}));

jest.mock('react-icons/fi', () => ({
    FiMapPin: () => <span>pin</span>,
    FiTruck: () => <span>truck</span>,
    FiDollarSign: () => <span>$</span>,
    FiClock: () => <span>clock</span>,
    FiPackage: () => <span>pkg</span>,
    FiX: () => <span data-testid="icon-x">x</span>,
    FiCheck: () => <span>check</span>,
    FiAlertCircle: () => <span>alert</span>,
    FiChevronRight: () => <span>›</span>,
}));

jest.mock('@/components/common/PageBreadCrumb', () => ({
    __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2>,
}));
jest.mock('@/components/form/Label', () => ({
    __esModule: true, default: ({ children }: any) => <label>{children}</label>,
}));
jest.mock('@/components/ui/button/Button', () => ({
    __esModule: true, default: ({ children, onClick, disabled, className }: any) => (
        <button onClick={onClick} disabled={disabled} className={className}>{children}</button>
    ),
}));

import RoutePlanningPage from '../page';

const mockFetchResponse = (data: any, ok = true) => Promise.resolve({
    ok,
    json: async () => data,
});

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => { });
    jest.spyOn(console, 'log').mockImplementation(() => { });
    jest.spyOn(console, 'warn').mockImplementation(() => { });

    global.fetch = jest.fn().mockImplementation((url) => {
        if (url.includes('/api/products')) return mockFetchResponse({ data: [{ id: 1, name: 'Product 1' }] });
        if (url.includes('/api/freight/predict')) return mockFetchResponse({ estimatedCost: 1500, source: 'ai-model' });
        if (url.includes('/api/freight/history')) return mockFetchResponse({ found: false });
        if (url.includes('/api/plant/nearby')) return mockFetchResponse({ suggestions: [] });
        if (url.includes('/api/saved-routes')) return mockFetchResponse({});
        return mockFetchResponse({});
    }) as jest.Mock;
});

afterEach(() => {
    (console.error as jest.Mock).mockRestore();
    (console.log as jest.Mock).mockRestore();
    (console.warn as jest.Mock).mockRestore();
});

describe('Route Planning Page', () => {
    test('renders basics and loads products', async () => {
        await act(async () => {
            render(<RoutePlanningPage />);
        });
        expect(screen.getByText('Route Planning')).toBeInTheDocument();
        await waitFor(() => {
            expect(screen.getByText('Product 1')).toBeInTheDocument();
        });
    });

    test('calculates route successfully with all summary data', async () => {
        const mockResult = {
            routes: [{
                legs: [{
                    distance: { value: 100000, text: '100 km' },
                    duration: { value: 3600, text: '1 hour' },
                    end_location: { lat: () => 21.2, lng: () => 79.1 }
                }]
            }]
        };
        mockRoute.mockResolvedValueOnce(mockResult);

        await act(async () => {
            render(<RoutePlanningPage />);
        });

        const originInput = screen.getByPlaceholderText('Enter starting location');
        const destInput = screen.getByPlaceholderText('Enter destination location');

        fireEvent.change(originInput, { target: { value: 'Nagpur' } });
        fireEvent.change(destInput, { target: { value: 'Mumbai' } });

        const calcButton = screen.getByText('Calculate Route');
        await act(async () => {
            fireEvent.click(calcButton);
        });

        await waitFor(() => {
            expect(screen.getByText('100.00 km')).toBeInTheDocument();
            expect(screen.getByText('1h 0m')).toBeInTheDocument();
            expect(screen.getByText('₹1,500')).toBeInTheDocument();
            expect(screen.getByText('Route calculated successfully!')).toBeInTheDocument();
        });
    });

    test('handles geocoding retry on ZERO_RESULTS', async () => {
        mockRoute.mockRejectedValueOnce({ code: 'ZERO_RESULTS' });
        mockRoute.mockResolvedValueOnce({
            routes: [{ legs: [{ distance: { value: 5000 }, duration: { value: 300 }, end_location: { lat: () => 21, lng: () => 79 } }] }]
        });

        await act(async () => {
            render(<RoutePlanningPage />);
        });

        fireEvent.change(screen.getByPlaceholderText('Enter starting location'), { target: { value: 'A' } });
        fireEvent.change(screen.getByPlaceholderText('Enter destination location'), { target: { value: 'B' } });

        await act(async () => {
            fireEvent.click(screen.getByText('Calculate Route'));
        });

        await waitFor(() => {
            expect(screen.getByText('5.00 km')).toBeInTheDocument();
        });
    });

    test('handles manufacturer search from History', async () => {
        const mockResult = {
            routes: [{ legs: [{ distance: { value: 1000 }, duration: { value: 60 }, end_location: { lat: () => 21, lng: () => 79 } }] }]
        };
        mockRoute.mockResolvedValueOnce(mockResult);

        (global.fetch as jest.Mock).mockImplementation((url) => {
            if (url.includes('/api/freight/history')) return mockFetchResponse({ found: true, data: { name: 'History Plant', party: 'P1', location: 'L1', distanceKm: '10' } });
            if (url.includes('/api/products')) return mockFetchResponse({ data: [] });
            if (url.includes('/api/freight/predict')) return mockFetchResponse({ estimatedCost: 1000, source: 'test' });
            return mockFetchResponse({});
        });

        await act(async () => {
            render(<RoutePlanningPage />);
        });

        fireEvent.change(screen.getByPlaceholderText('Enter starting location'), { target: { value: 'A' } });
        fireEvent.change(screen.getByPlaceholderText('Enter destination location'), { target: { value: 'B' } });

        await act(async () => {
            fireEvent.click(screen.getByText('Calculate Route'));
        });

        await waitFor(() => {
            expect(screen.getByText(/Supply Points \(History\)/)).toBeInTheDocument();
            expect(screen.getByText('History Plant')).toBeInTheDocument();
        });
    });

    test('handles manufacturer search from DB', async () => {
        const mockResult = {
            routes: [{ legs: [{ distance: { value: 1000 }, duration: { value: 60 }, end_location: { lat: () => 21, lng: () => 79 } }] }]
        };
        mockRoute.mockResolvedValueOnce(mockResult);

        (global.fetch as jest.Mock).mockImplementation((url) => {
            if (url.includes('/api/freight/history')) return mockFetchResponse({ found: false });
            if (url.includes('/api/plant/nearby')) return mockFetchResponse({ suggestions: [{ source: 'INTERNAL_DB', data: [{ name: 'DB Plant', distance: '5 km', handler: 'H1', location: 'Loc' }] }] });
            if (url.includes('/api/products')) return mockFetchResponse({ data: [] });
            if (url.includes('/api/freight/predict')) return mockFetchResponse({ estimatedCost: 1000, source: 'test' });
            return mockFetchResponse({});
        });

        await act(async () => {
            render(<RoutePlanningPage />);
        });

        fireEvent.change(screen.getByPlaceholderText('Enter starting location'), { target: { value: 'A' } });
        fireEvent.change(screen.getByPlaceholderText('Enter destination location'), { target: { value: 'B' } });

        await act(async () => {
            fireEvent.click(screen.getByText('Calculate Route'));
        });

        await waitFor(() => {
            expect(screen.getByText(/Supply Points \(DB\)/)).toBeInTheDocument();
            expect(screen.getByText('DB Plant')).toBeInTheDocument();
        });
    });

    test('handles Google Places fallback for manufacturers', async () => {
        const mockResult = {
            routes: [{ legs: [{ distance: { value: 1000 }, duration: { value: 60 }, end_location: { lat: () => 21, lng: () => 79 } }] }]
        };
        mockRoute.mockResolvedValueOnce(mockResult);

        (global.fetch as jest.Mock).mockImplementation((url) => {
            if (url.includes('/api/freight/history')) return mockFetchResponse({ found: false });
            if (url.includes('/api/plant/nearby')) return mockFetchResponse({ suggestions: [] });
            if (url.includes('/api/products')) return mockFetchResponse({ data: [] });
            if (url.includes('/api/freight/predict')) return mockFetchResponse({ estimatedCost: 1000, source: 'test' });
            return mockFetchResponse({});
        });

        mockNearbySearch.mockImplementation((req, cb) => {
            cb([{ name: 'Google Plant', geometry: { location: { lat: () => 21.1, lng: () => 79.1 } }, vicinity: 'Near' }], 'OK');
        });

        await act(async () => {
            render(<RoutePlanningPage />);
        });

        fireEvent.change(screen.getByPlaceholderText('Enter starting location'), { target: { value: 'A' } });
        fireEvent.change(screen.getByPlaceholderText('Enter destination location'), { target: { value: 'B' } });

        await act(async () => {
            fireEvent.click(screen.getByText('Calculate Route'));
        });

        await waitFor(() => {
            expect(screen.getByText(/Supply Points \(Google\)/)).toBeInTheDocument();
            expect(screen.getByText('Google Plant')).toBeInTheDocument();
        }, { timeout: 3000 });
    });

    test('saves route via modal and creates quote', async () => {
        mockRoute.mockResolvedValue({
            routes: [{ legs: [{ distance: { value: 1000 }, duration: { value: 60 }, end_location: { lat: () => 0, lng: () => 0 } }] }]
        });

        await act(async () => {
            render(<RoutePlanningPage />);
        });

        fireEvent.change(screen.getByPlaceholderText('Enter starting location'), { target: { value: 'A' } });
        fireEvent.change(screen.getByPlaceholderText('Enter destination location'), { target: { value: 'B' } });
        await act(async () => {
            fireEvent.click(screen.getByText('Calculate Route'));
        });

        await waitFor(() => screen.getByText('1.00 km'));

        // Save Route
        fireEvent.click(screen.getByText('💾 Save Route'));
        await waitFor(() => expect(screen.getByRole('heading', { name: 'Save Route' })).toBeInTheDocument());
        fireEvent.click(screen.getByRole('button', { name: 'Save Route' }));
        await waitFor(() => expect(screen.getByText('Route saved successfully!')).toBeInTheDocument());

        // Create Quote
        fireEvent.click(screen.getByText(/Create Quote/));
        expect(mockPush).toHaveBeenCalledWith(expect.stringContaining('/quotation?'));
    });

    test('handles API failures for products and cost', async () => {
        (global.fetch as jest.Mock).mockImplementation((url) => {
            if (url.includes('/api/products')) return mockFetchResponse({}, false);
            if (url.includes('/api/freight/predict')) return mockFetchResponse({}, false);
            return mockFetchResponse({});
        });

        mockRoute.mockResolvedValue({
            routes: [{ legs: [{ distance: { value: 1000 }, duration: { value: 60 }, end_location: { lat: () => 0, lng: () => 0 } }] }]
        });

        await act(async () => {
            render(<RoutePlanningPage />);
        });

        await waitFor(() => expect(console.error).toHaveBeenCalledWith("Failed to fetch products"));

        fireEvent.change(screen.getByPlaceholderText('Enter starting location'), { target: { value: 'A' } });
        fireEvent.change(screen.getByPlaceholderText('Enter destination location'), { target: { value: 'B' } });
        await act(async () => {
            fireEvent.click(screen.getByText('Calculate Route'));
        });

        await waitFor(() => {
            expect(screen.getByText('Cost prediction failed. Using local estimates.')).toBeInTheDocument();
        });
    });

    test('handles various route errors', async () => {
        await act(async () => {
            render(<RoutePlanningPage />);
        });

        const originInput = screen.getByPlaceholderText('Enter starting location');
        const destInput = screen.getByPlaceholderText('Enter destination location');
        fireEvent.change(originInput, { target: { value: 'A' } });
        fireEvent.change(destInput, { target: { value: 'B' } });

        // NOT_FOUND
        mockRoute.mockRejectedValueOnce({ code: 'NOT_FOUND' });
        await act(async () => { fireEvent.click(screen.getByText('Calculate Route')); });
        await waitFor(() => expect(screen.getByText('Location not found. Try adding city/state name.')).toBeInTheDocument());

        // INVALID_REQUEST
        mockRoute.mockRejectedValueOnce({ code: 'INVALID_REQUEST' });
        await act(async () => { fireEvent.click(screen.getByText('Calculate Route')); });
        await waitFor(() => expect(screen.getByText('Invalid Request. Are inputs correct?')).toBeInTheDocument());

        // Generic Error
        mockRoute.mockRejectedValueOnce({ code: 'OTHER', message: 'Something went wrong' });
        await act(async () => { fireEvent.click(screen.getByText('Calculate Route')); });
        await waitFor(() => expect(screen.getByText('Error: Something went wrong')).toBeInTheDocument());
    });

    test('handles geocode failure in handleZeroResultsError', async () => {
        mockRoute.mockRejectedValueOnce({ code: 'ZERO_RESULTS' });
        mockGeocode.mockImplementation((req, cb) => {
            if (cb) cb([], 'ERROR');
            return Promise.resolve({ results: [], status: 'ERROR' });
        });

        await act(async () => {
            render(<RoutePlanningPage />);
        });
        fireEvent.change(screen.getByPlaceholderText('Enter starting location'), { target: { value: 'A' } });
        fireEvent.change(screen.getByPlaceholderText('Enter destination location'), { target: { value: 'B' } });

        await act(async () => { fireEvent.click(screen.getByText('Calculate Route')); });

        await waitFor(() => {
            expect(screen.getByText(/No route found: one or both locations couldn't be resolved/)).toBeInTheDocument();
        });
    });

    test('handles empty waypoint and removal', async () => {
        await act(async () => {
            render(<RoutePlanningPage />);
        });

        fireEvent.click(screen.getByText('+ Add Waypoint'));
        const wpInput = await screen.findByPlaceholderText('Waypoint 1');
        fireEvent.change(wpInput, { target: { value: 'Test Waypoint' } });

        const removeBtns = screen.getAllByTestId('icon-x');
        // The last one should be the waypoint removal btn. The first one is the toast close icon if a toast is active.
        // Actually, no toast initially.
        fireEvent.click(removeBtns[0]);

        expect(screen.queryByPlaceholderText('Waypoint 1')).not.toBeInTheDocument();
    });

    test('clears all data', async () => {
        await act(async () => {
            render(<RoutePlanningPage />);
        });
        const originInput = screen.getByPlaceholderText('Enter starting location');
        fireEvent.change(originInput, { target: { value: 'Nagpur' } });

        fireEvent.click(screen.getByText('Clear'));

        expect((originInput as HTMLInputElement).value).toBe('');
    });
});
