import sys, os
out, *files = sys.argv[1:]
with open(out, 'w') as f:
    f.write('#include <cstring>\n#include <cstddef>\n')
    for i, p in enumerate(files):
        d = open(p, 'rb').read()
        f.write(f'static const unsigned char d{i}[] = {{' + ','.join(map(str, d)) + ',0};\n')
    f.write('const unsigned char* embedded(const char* name, size_t& n) {\n')
    for i, p in enumerate(files):
        f.write(f'  if (!strcmp(name, "{os.path.basename(p)}")) {{ n = sizeof(d{i}) - 1; return d{i}; }}\n')
    f.write('  n = 0; return nullptr;\n}\n')
