.PHONY: install test run demo eval clean

install:
	npm install

test:
	npm test

run:
	npm start

demo:
	npm run demo

eval:
	npm run eval

clean:
	rm -rf node_modules
