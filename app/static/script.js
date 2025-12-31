document.addEventListener('DOMContentLoaded', () => {
    fetchStructure();

    // Global click to hide context menu
    document.addEventListener('click', (e) => {
        const menu = document.getElementById('context-menu');
        if (menu.style.display === 'block') {
            menu.style.display = 'none';
        }
    });

    // Handle "Run" click in context menu
    // We need to identify which file was right-clicked.
    // We can store the selected path in a global or data attribute of the menu.
    document.querySelector('#context-menu .menu-item:first-child').addEventListener('click', () => {
        const menu = document.getElementById('context-menu');
        const path = menu.dataset.targetPath;
        if (path) {
            runTests(path);
        }
    });
});

async function fetchStructure() {
    try {
        const response = await fetch('/api/structure');
        const data = await response.json();
        const container = document.getElementById('file-tree');
        container.innerHTML = renderTree(data);

        setupTreeInteractions();
    } catch (e) {
        console.error("Error fetching structure:", e);
    }
}

function renderTree(items, level = 0) {
    let html = '<div>';

    // Sort items: Directories first, then files
    items.sort((a, b) => {
        if (a.type === b.type) return a.name.localeCompare(b.name);
        return a.type === 'directory' ? -1 : 1;
    });

    items.forEach(item => {
        const indent = level * 15;
        const iconClass = item.type === 'directory' ? 'folder' : 'robot';
        const icon = item.type === 'directory' ? '<i class="fas fa-folder tree-icon folder"></i>' : '<i class="fas fa-file-code tree-icon robot"></i>';

        html += `
            <div class="tree-item" data-path="${item.path}" data-type="${item.type}" style="padding-left: ${indent + 5}px">
                <span class="tree-icon">${icon}</span>
                <span>${item.name}</span>
            </div>
        `;

        if (item.children) {
            html += renderTree(item.children, level + 1);
        }
    });
    html += '</div>';
    return html;
}

function setupTreeInteractions() {
    const items = document.querySelectorAll('.tree-item');
    items.forEach(item => {
        // Selection
        item.addEventListener('click', (e) => {
            document.querySelectorAll('.tree-item').forEach(el => el.classList.remove('selected'));
            item.classList.add('selected');

            if (item.dataset.type === 'file' && item.dataset.path.endsWith('.robot')) {
                openFile(item.dataset.path);
            }
        });

        // Context Menu
        item.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            // Select the item
            document.querySelectorAll('.tree-item').forEach(el => el.classList.remove('selected'));
            item.classList.add('selected');

            const menu = document.getElementById('context-menu');
            menu.style.top = `${e.clientY}px`;
            menu.style.left = `${e.clientX}px`;
            menu.style.display = 'block';

            // Store target path on the menu element
            menu.dataset.targetPath = item.dataset.path;
        });
    });
}

async function openFile(path) {
    try {
        const response = await fetch(`/api/file?path=${encodeURIComponent(path)}`);
        if (!response.ok) throw new Error('Failed to load file');
        const data = await response.json();

        renderEditor(data.content);

        // Update breadcrumb
        const parts = path.split('/');
        const filename = parts[parts.length - 1];
        document.querySelector('.breadcrumb').innerHTML = `
            <span>${filename}</span> <i class="fas fa-chevron-right"></i> <span>Increasing values</span>
        `;

    } catch (e) {
        console.error(e);
    }
}

function renderEditor(content) {
    const container = document.getElementById('editor-container');
    const lines = content.split('\n');

    let tableHtml = '<table class="editor-table">';
    lines.forEach((line, index) => {
        tableHtml += `<tr>`;
        tableHtml += `<td class="line-number">${index + 1}</td>`;

        const parts = line.split(/\s{2,}/).filter(p => p.trim() !== '');

        if (parts.length === 0) {
            tableHtml += `<td></td><td></td><td></td><td></td>`;
        } else {
            parts.forEach((part, colIndex) => {
                let cellClass = '';
                if (line.trim().startsWith('***')) cellClass = 'cell-keyword';
                else if (line.trim().startsWith('#')) cellClass = 'cell-comment';
                else if (colIndex === 0 && !part.startsWith('$') && !part.startsWith('@')) cellClass = 'cell-keyword';
                else if (part.startsWith('$') || part.startsWith('@')) cellClass = 'cell-variable';
                else cellClass = 'cell-string';

                tableHtml += `<td class="${cellClass}">${part}</td>`;
            });
            for(let i=parts.length; i<5; i++) {
                 tableHtml += `<td></td>`;
            }
        }

        tableHtml += `</tr>`;
    });
    tableHtml += '</table>';

    container.innerHTML = tableHtml;
}

async function runTests(path) {
    if (!path) return;

    alert(`Starting run for: ${path}`);

    try {
        const response = await fetch('/api/run', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                files: [path]
            })
        });

        const result = await response.json();

        if (result.return_code === 0) {
            alert("Tests Passed!");
        } else {
            alert(`Tests Failed with code ${result.return_code}. Check output directory.`);
        }

    } catch (error) {
        alert(`Error: ${error.message}`);
    }
}
