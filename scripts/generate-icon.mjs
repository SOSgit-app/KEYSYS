import { writeFileSync } from 'fs'
import pngToIco from 'png-to-ico'

const buffer = await pngToIco('resources/icon.png')
writeFileSync('resources/icon.ico', buffer)
console.log(`Created resources/icon.ico (${buffer.length} bytes)`)
