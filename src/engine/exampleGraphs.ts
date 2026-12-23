/**
 * Hand-built example graphs (v2.1 Day 22): one per graph recipe
 * (algorithmGraphs.ts), so every algorithm has an example chosen to show what it
 * does. Unlike the generated graphs these never change.
 *
 * nodes: "x,y" positions on the 800 by 500 canvas, in order; they become A, B, C...
 * edges: "AB" (from A to B), with the weight after it in a weighted graph: "AB4".
 * The first node is the default start (or source), the last the goal (or sink).
 */
import { addEdge, addNode, createGraph } from '../model/graph'
import type { Graph } from '../model/graph'
import { recipeFor } from './algorithmGraphs'
import type { GraphRecipe } from './algorithmGraphs'

interface ExampleSpec {
  title: string
  /** One sentence on what to watch for. */
  teaches: string
  directed: boolean
  weighted: boolean
  nodes: string
  edges: string
}

export interface Example {
  title: string
  teaches: string
  graph: Graph
}

export const EXAMPLES: Readonly<Record<GraphRecipe, ExampleSpec>> = {
  connected: {
    title: 'Levels and branches',
    teaches: 'Breadth-first search reaches H in fewer edges than a depth-first walk may take.',
    directed: false,
    weighted: false,
    nodes: '80,250 230,110 230,390 400,60 400,250 400,440 570,150 720,300',
    edges: 'AB AC BD BE CE CF DG EG FH GH',
  },
  'weighted-connected': {
    title: 'Cheap is not short',
    teaches: 'The cheapest way from A to F uses three edges, while the two-edge way costs more.',
    directed: false,
    weighted: true,
    nodes: '80,250 270,90 270,410 530,90 530,410 720,250',
    edges: 'AB2 BD2 DF2 AC1 CF9 BC3 CE4 DE1 EF5',
  },
  spanning: {
    title: 'Distinct weights',
    teaches: 'Every weight is different, so there is exactly one minimum spanning tree.',
    directed: false,
    weighted: true,
    nodes: '100,250 280,90 280,410 520,90 520,410 700,250',
    edges: 'AB4 AC3 BC5 BD6 CE7 BE11 DE8 DF9 EF2 CD10',
  },
  negative: {
    title: 'Negative edges, no negative cycle',
    teaches: 'A longer route through a negative edge ends up cheaper (the Bellman-Ford textbook graph).',
    directed: true,
    weighted: true,
    nodes: '90,250 290,90 620,90 290,410 620,410',
    edges: 'AB6 AD7 BD8 BC5 BE-4 DC-3 DE9 CB-2 EA2 EC7',
  },
  flow: {
    title: 'Where is the bottleneck?',
    teaches: 'The maximum flow from A to F is 23 (the textbook flow network).',
    directed: true,
    weighted: true,
    nodes: '70,250 270,100 270,400 530,100 530,400 730,250',
    edges: 'AB16 AC13 BD12 CB4 CE14 DC9 DF20 ED7 EF4',
  },
  matching: {
    title: 'Workers and jobs',
    teaches: 'All four on the left can be matched, but not by taking the first free partner each time.',
    directed: false,
    weighted: false,
    nodes: '220,70 220,190 220,310 220,430 580,70 580,190 580,310 580,430',
    edges: 'AE AF BE CF CG DG DH',
  },
  euler: {
    title: 'A star inside a ring',
    teaches: 'Every node has an even degree, so one walk can use every edge once and return.',
    directed: false,
    weighted: false,
    nodes: '400,50 590,150 590,350 400,450 210,350 210,150',
    edges: 'AB BC CD DE EF FA AC CE EA',
  },
  coloring: {
    title: 'The Petersen graph',
    teaches: 'Three colors are enough, although it looks as if more were needed.',
    directed: false,
    weighted: false,
    nodes: '400,40 640,200 550,450 250,450 160,200 400,140 510,225 470,350 330,350 290,225',
    edges: 'AB BC CD DE EA AF BG CH DI EJ FH HJ JG GI IF',
  },
  dangling: {
    title: 'A dead end',
    teaches: 'C collects links from many pages, and F has no way out.',
    directed: true,
    weighted: false,
    nodes: '130,120 400,60 400,250 130,380 400,440 690,250',
    edges: 'AB AC BC CA DC ED EC CF',
  },
  clusters: {
    title: 'Three friend groups',
    teaches: 'Each triangle is a community, joined to the next by a single edge.',
    directed: false,
    weighted: false,
    nodes: '90,90 250,90 170,210 330,400 470,400 400,280 550,90 710,90 630,210',
    edges: 'AB BC CA DE EF FD GH HI IG CF FI',
  },
  tour: {
    title: 'Nearest is not best',
    teaches: 'Always going to the nearest unvisited city gives a longer round trip than the best one.',
    directed: false,
    weighted: true,
    nodes: '400,60 660,220 560,430 240,430 140,220',
    edges: 'AB1 AC5 AD3 AE9 BC2 BD6 BE7 CD3 CE8 DE4',
  },
  dag: {
    title: 'Course prerequisites',
    teaches: 'An arrow means "must come before"; more than one valid order exists.',
    directed: true,
    weighted: false,
    nodes: '80,250 240,120 240,380 420,190 420,390 590,250 730,250',
    edges: 'AB AC BD CD CE DF EF FG',
  },
  components: {
    title: 'Three loops',
    teaches: 'Each loop is one strongly connected component; the links between loops go one way.',
    directed: true,
    weighted: false,
    nodes: '90,120 250,120 170,260 330,340 490,340 410,460 570,120 720,120',
    edges: 'AB BC CA CD DE EF FD EG GH HG',
  },
  bridged: {
    title: 'Weak links',
    teaches: 'Removing the edge C-D or F-G splits the graph; the triangle edges are safe.',
    directed: false,
    weighted: false,
    nodes: '90,140 90,360 220,250 380,250 510,140 510,360 690,360',
    edges: 'AB BC CA CD DE EF FD FG',
  },
}

/** A fresh copy of the example for a recipe, built through the model's own functions. */
export function buildExample(recipe: GraphRecipe): Example {
  const spec = EXAMPLES[recipe]
  let graph = createGraph({ directed: spec.directed, weighted: spec.weighted })
  spec.nodes.split(' ').forEach((position, i) => {
    const [x, y] = position.split(',').map(Number)
    graph = addNode(graph, { id: String.fromCharCode(65 + i), x, y })
  })
  spec.edges.split(' ').forEach((code, i) => {
    const weight = code.slice(2)
    graph = addEdge(graph, {
      id: `e${i + 1}`,
      source: code.charAt(0),
      target: code.charAt(1),
      ...(weight === '' ? {} : { weight: Number(weight) }),
    })
  })
  return { title: spec.title, teaches: spec.teaches, graph }
}

/** The example for an algorithm, or undefined when it has no recipe. */
export function exampleFor(algorithmId: string): Example | undefined {
  const recipe = recipeFor(algorithmId)
  return recipe === undefined ? undefined : buildExample(recipe)
}
