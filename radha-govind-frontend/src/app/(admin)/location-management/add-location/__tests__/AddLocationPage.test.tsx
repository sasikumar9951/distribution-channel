import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockBack = jest.fn();
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ back: mockBack, push: mockPush }) }));
jest.mock('@react-google-maps/api', () => ({
    GoogleMap: ({ children, onClick }: any) => <div data-testid="map" onClick={() => onClick({ latLng: { lat: () => 10.123, lng: () => 20.456 } })}>{children}</div>,
    useJsApiLoader: () => ({ isLoaded: true }),
    Marker: ({ position }: any) => <div data-testid="marker">{position.lat},{position.lng}</div>,
}));
jest.mock('@/components/common/PageBreadCrumb', () => ({ __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2> }));
jest.mock('@/components/common/ComponentCard', () => ({ __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div> }));
jest.mock('@/components/ui/button/Button', () => ({ __esModule: true, default: ({ children, onClick, disabled }: any) => <button onClick={onClick} disabled={disabled}>{children}</button> }));
jest.mock('@/components/form/Label', () => ({ __esModule: true, default: ({ children }: any) => <label>{children}</label> }));
jest.mock('@/components/form/input/InputField', () => ({ __esModule: true, default: ({ value, onChange, placeholder }: any) => <input value={value} onChange={onChange} placeholder={placeholder} /> }));

import AddLocationPage from '../page';

beforeEach(() => {
    window.alert = jest.fn();
    globalThis.google = {
        maps: {
            Geocoder: class {
                geocode(request: any, callback: any) {
                    callback([{ formatted_address: 'Mocked Map Address' }], 'OK');
                }
            }
        }
    } as any;
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [{ id: 1, pname: 'Party A', city: 'Chennai', state: 'TN' }] }) }) as jest.Mock;
});

describe('Add Location Page', () => {
    test('renders Add New Location breadcrumb', async () => {
        render(<AddLocationPage />);
        await waitFor(() => expect(screen.getByText('Add New Location')).toBeInTheDocument());
    });

    test('renders Location Details card', async () => {
        render(<AddLocationPage />);
        await waitFor(() => expect(screen.getByText('Location Details')).toBeInTheDocument());
    });

    test('renders Google Map placeholder initially', async () => {
        render(<AddLocationPage />);
        await waitFor(() => expect(screen.getByTestId('map')).toBeInTheDocument());
    });

    test('renders Location Name input', async () => {
        render(<AddLocationPage />);
        await waitFor(() => expect(screen.getByPlaceholderText('E.g., Chennai Port')).toBeInTheDocument());
    });

    test('renders Address input', async () => {
        render(<AddLocationPage />);
        await waitFor(() => expect(screen.getByPlaceholderText('Map la select pannunga...')).toBeInTheDocument());
    });

    test('renders Save Location button', async () => {
        render(<AddLocationPage />);
        await waitFor(() => expect(screen.getByText('Save Location')).toBeInTheDocument());
    });

    test('renders Cancel button', async () => {
        render(<AddLocationPage />);
        await waitFor(() => expect(screen.getByText('Cancel')).toBeInTheDocument());
    });

    test('clicking Cancel calls router.back', async () => {
        render(<AddLocationPage />);
        await waitFor(() => screen.getByText('Cancel'));
        fireEvent.click(screen.getByText('Cancel'));
        expect(mockBack).toHaveBeenCalled();
    });

    test('shows alert when no party selected', async () => {
        render(<AddLocationPage />);
        await waitFor(() => screen.getByText('Save Location'));
        fireEvent.click(screen.getByText('Save Location'));
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Please select a Party'));
    });

    test('loads parties in dropdown after fetch', async () => {
        render(<AddLocationPage />);
        await waitFor(() => expect(screen.getByText('-- Select a Party --')).toBeInTheDocument());
    });

    test('handles map click and reverse geocoding', async () => {
        render(<AddLocationPage />);
        await waitFor(() => expect(screen.getByTestId('map')).toBeInTheDocument());

        act(() => { fireEvent.click(screen.getByTestId('map')); });

        await waitFor(() => {
            expect(screen.getByTestId('marker')).toBeInTheDocument();
        });

        const addressInput = screen.getByPlaceholderText('Map la select pannunga...') as HTMLInputElement;
        expect(addressInput.value).toBe('Mocked Map Address');
    });

    test('handles form input changes and successful save', async () => {
        render(<AddLocationPage />);
        await waitFor(() => screen.getByText('-- Select a Party --'));

        const locationNameInput = screen.getByPlaceholderText('E.g., Chennai Port');
        act(() => { fireEvent.change(locationNameInput, { target: { value: 'New Test Loc' } }); });

        const cityInput = screen.getByPlaceholderText('E.g., Jabalpur, Madhya Pradesh');
        act(() => { fireEvent.change(cityInput, { target: { value: 'Test City' } }); });

        const addressInput = screen.getByPlaceholderText('Map la select pannunga...');
        act(() => { fireEvent.change(addressInput, { target: { value: 'Manual Address' } }); });

        const partySelect = screen.getByRole('combobox');
        act(() => { fireEvent.change(partySelect, { target: { value: '1' } }); });

        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => ({ message: 'Success' }),
        }) as jest.Mock;

        await act(async () => { fireEvent.click(screen.getByText('Save Location')); });

        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/plant'), expect.objectContaining({
            method: 'POST',
            body: expect.stringContaining('New Test Loc'),
        }));

        expect(window.alert).toHaveBeenCalledWith('Location added successfully!');
        expect(mockPush).toHaveBeenCalledWith('/location-management');
    });

    test('handles save api error response', async () => {
        render(<AddLocationPage />);
        await waitFor(() => screen.getByText('-- Select a Party --'));

        const partySelect = screen.getByRole('combobox');
        act(() => { fireEvent.change(partySelect, { target: { value: '1' } }); });

        global.fetch = jest.fn().mockResolvedValue({
            ok: false, json: async () => ({ error: 'Party invalid' }),
        }) as jest.Mock;

        await act(async () => { fireEvent.click(screen.getByText('Save Location')); });

        expect(window.alert).toHaveBeenCalledWith('Error: Party invalid');
    });

    test('handles save exception', async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
        render(<AddLocationPage />);
        await waitFor(() => screen.getByText('-- Select a Party --'));

        const partySelect = screen.getByRole('combobox');
        act(() => { fireEvent.change(partySelect, { target: { value: '1' } }); });

        global.fetch = jest.fn().mockRejectedValue(new Error('Network Crash'));

        await act(async () => { fireEvent.click(screen.getByText('Save Location')); });

        expect(window.alert).toHaveBeenCalledWith('An error occurred while saving.');
        errorSpy.mockRestore();
    });

    test('handles initial fetch parties error', async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
        global.fetch = jest.fn().mockResolvedValue({ ok: false }) as jest.Mock;
        render(<AddLocationPage />);
        await waitFor(() => expect(errorSpy).toHaveBeenCalledWith('Failed to fetch parties'));
        errorSpy.mockRestore();
    });

    test('handles initial fetch parties exception', async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
        global.fetch = jest.fn().mockRejectedValue(new Error('Fetch crash')) as jest.Mock;
        render(<AddLocationPage />);
        await waitFor(() => expect(errorSpy).toHaveBeenCalledWith('Error fetching parties:', expect.any(Error)));
        errorSpy.mockRestore();
    });
});
