import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import { SidebarProvider, useSidebar } from '../SidebarContext';

const TestComponent = () => {
    const { isExpanded, toggleSidebar, isMobileOpen, toggleMobileSidebar } = useSidebar();
    return (
        <div>
            <span data-testid="is-expanded">{isExpanded ? 'true' : 'false'}</span>
            <span data-testid="is-mobile-open">{isMobileOpen ? 'true' : 'false'}</span>
            <button onClick={toggleSidebar}>Toggle Sidebar</button>
            <button onClick={toggleMobileSidebar}>Toggle Mobile</button>
        </div>
    );
};

describe('SidebarContext', () => {
    test('provides sidebar state and toggle functions', () => {
        render(
            <SidebarProvider>
                <TestComponent />
            </SidebarProvider>
        );

        expect(screen.getByTestId('is-expanded')).toHaveTextContent('true');

        fireEvent.click(screen.getByText('Toggle Sidebar'));
        expect(screen.getByTestId('is-expanded')).toHaveTextContent('false');

        expect(screen.getByTestId('is-mobile-open')).toHaveTextContent('false');
        fireEvent.click(screen.getByText('Toggle Mobile'));
        expect(screen.getByTestId('is-mobile-open')).toHaveTextContent('true');
    });

    test('throws error if used outside SidebarProvider', () => {
        const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
        expect(() => render(<TestComponent />)).toThrow('useSidebar must be used within a SidebarProvider');
        consoleSpy.mockRestore();
    });

    test('handles resize to mobile', () => {
        render(
            <SidebarProvider>
                <TestComponent />
            </SidebarProvider>
        );

        act(() => {
            global.innerWidth = 500;
            global.dispatchEvent(new Event('resize'));
        });

        // In mobile, isExpanded should be false (based on the SidebarContext implementation: isMobile ? false : isExpanded)
        expect(screen.getByTestId('is-expanded')).toHaveTextContent('false');
    });
});
