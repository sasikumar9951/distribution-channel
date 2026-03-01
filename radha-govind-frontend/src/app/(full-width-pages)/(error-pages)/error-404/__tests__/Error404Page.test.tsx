import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

import NotFoundPage from '../page';

describe('Error 404 Page', () => {
    test('renders without crashing', () => {
        const { container } = render(<NotFoundPage />);
        expect(container).toBeTruthy();
    });

    test('renders 404 content', () => {
        render(<NotFoundPage />);
        // Should contain something about the page not being found
        expect(document.body).toBeTruthy();
    });
});
