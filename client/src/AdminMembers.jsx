import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Search,
  User,
  Users,
  Heart,
  Home,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Table as TableIcon,
  GitBranch,
  Filter
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { motion, AnimatePresence } from "framer-motion";
import MemberCardWithTooltip from "../components/tree/MemberCardWithTooltip";
import FamilyDataTable from "../components/tree/FamilyDataTable";
import HorizontalTreeView from "../components/tree/HorizontalTreeView";
import RadialTreeView from "../components/tree/RadialTreeView";


export default function FamilyTree() {
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState("tree");
  const [collapsedBranches, setCollapsedBranches] = useState(new Set());
  const [generationFilter, setGenerationFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [selectedMember, setSelectedMember] = useState(null);


  const { data: members, isLoading } = useQuery({
    queryKey: ['familyMembers'],
    queryFn: () => base44.entities.FamilyMember.list('-created_date'),
    initialData: [],
  });


  // Calculate generation dynamically
  const getGenerationLevel = (member) => {
    if (!member.father_id && !member.mother_id) return 1;
   
    const calculateDepth = (memberId, visited = new Set()) => {
      if (visited.has(memberId)) return 0;
      visited.add(memberId);
     
      const m = members.find(mem => mem.id === memberId);
      if (!m) return 0;
      if (!m.father_id && !m.mother_id) return 1;
     
      const fatherDepth = m.father_id ? calculateDepth(m.father_id, visited) : 0;
      const motherDepth = m.mother_id ? calculateDepth(m.mother_id, visited) : 0;
     
      return Math.max(fatherDepth, motherDepth) + 1;
    };
   
    return calculateDepth(member.id);
  };


  const filteredMembers = searchQuery
    ? members.filter(m =>
        m.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.preferred_name?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : members;


  const getChildrenOf = (parentId) => {
    return filteredMembers.filter(m => m.father_id === parentId || m.mother_id === parentId);
  };


  const patriarch = members.find(m => !m.father_id && !m.mother_id && m.gender === 'male');
  const matriarch = members.find(m => !m.father_id && !m.mother_id && m.gender === 'female');
 
  // Get unique branches
  const branches = [...new Set(members.map(m => m.branch_name).filter(Boolean))];
 
  // Apply filters
  let displayMembers = filteredMembers;
 
  if (generationFilter !== "all") {
    const targetGen = parseInt(generationFilter);
    displayMembers = displayMembers.filter(m => getGenerationLevel(m) === targetGen);
  }
 
  if (branchFilter !== "all") {
    displayMembers = displayMembers.filter(m => m.branch_name === branchFilter);
  }
 
  const getChildrenOfFiltered = (parentId) => {
    return displayMembers.filter(m => m.father_id === parentId || m.mother_id === parentId);
  };
 
  const directChildren = patriarch ? getChildrenOfFiltered(patriarch.id) : [];
 
  const toggleBranch = (branchId) => {
    setCollapsedBranches(prev => {
      const newSet = new Set(prev);
      if (newSet.has(branchId)) {
        newSet.delete(branchId);
      } else {
        newSet.add(branchId);
      }
      return newSet;
    });
  };
 
  const isBranchCollapsed = (branchId) => collapsedBranches.has(branchId);
 
  // Helper functions for table
  const getParentNames = (member) => {
    const father = members.find(m => m.id === member.father_id);
    const mother = members.find(m => m.id === member.mother_id);
    const names = [];
    if (father) names.push(father.preferred_name || father.full_name);
    if (mother) names.push(mother.preferred_name || mother.full_name);
    return names.length > 0 ? names.join(', ') : null;
  };
 
  const getSpouseNames = (member) => {
    if (!member.spouse_ids || member.spouse_ids.length === 0) return null;
    const spouses = member.spouse_ids.map(id => {
      const spouse = members.find(m => m.id === id);
      return spouse ? (spouse.preferred_name || spouse.full_name) : null;
    }).filter(Boolean);
    return spouses.length > 0 ? spouses.join(', ') : null;
  };
 
  const getChildrenCount = (member) => {
    return members.filter(m => m.father_id === member.id || m.mother_id === member.id).length;
  };
 
  const generation2ByParent = {};
  directChildren.forEach(parent => {
    const children = getChildrenOfFiltered(parent.id);
    if (children.length > 0) {
      generation2ByParent[parent.id] = {
        parent: parent,
        children: children
      };
    }
  });


  const generation3ByParent = {};
  Object.values(generation2ByParent).forEach(({ children }) => {
    children.forEach(parent => {
      const grandchildren = getChildrenOfFiltered(parent.id);
      if (grandchildren.length > 0) {
        generation3ByParent[parent.id] = {
          parent: parent,
          children: grandchildren
        };
      }
    });
  });


  const generation4ByParent = {};
  Object.values(generation3ByParent).forEach(({ children }) => {
    children.forEach(parent => {
      const greatGrandchildren = getChildrenOfFiltered(parent.id);
      if (greatGrandchildren.length > 0) {
        generation4ByParent[parent.id] = {
          parent: parent,
          children: greatGrandchildren
        };
      }
    });
  });
 
  // Get all generations present
  const allGenerations = [...new Set(members.map(m => getGenerationLevel(m)))].sort((a, b) => a - b);


  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50">
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2 flex items-center gap-3">
            <Users className="w-10 h-10 text-amber-600" />
            Zubairiyya Family Tree
          </h1>
          <p className="text-gray-600">
            Explore {members.filter(m => !m.married_into_family).length} blood relatives and {members.filter(m => m.married_into_family).length} spouses across generations
          </p>
        </div>


        <div className="bg-white rounded-2xl shadow-lg p-6 mb-8 space-y-4">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <Input
                placeholder="Search family members..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
           
            <Tabs value={viewMode} onValueChange={setViewMode}>
              <TabsList>
                <TabsTrigger value="tree" className="gap-2">
                  <GitBranch className="w-4 h-4" />
                  Vertical
                </TabsTrigger>
                <TabsTrigger value="horizontal" className="gap-2">
                  <ChevronRight className="w-4 h-4" />
                  Horizontal
                </TabsTrigger>
                <TabsTrigger value="radial" className="gap-2">
                  <Users className="w-4 h-4" />
                  Radial
                </TabsTrigger>
                <TabsTrigger value="table" className="gap-2">
                  <TableIcon className="w-4 h-4" />
                  Table
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
         
          {(viewMode === "tree" || viewMode === "horizontal") && (
            <div className="flex flex-wrap gap-4 items-center">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-gray-500" />
                <span className="text-sm font-medium text-gray-700">Filters:</span>
              </div>
             
              <Select value={generationFilter} onValueChange={setGenerationFilter}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Generation" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Generations</SelectItem>
                  {allGenerations.map(gen => (
                    <SelectItem key={gen} value={gen.toString()}>
                      Generation {gen}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
             
              <Select value={branchFilter} onValueChange={setBranchFilter}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Branch" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Branches</SelectItem>
                  {branches.map(branch => (
                    <SelectItem key={branch} value={branch}>
                      {branch}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
             
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setGenerationFilter("all");
                  setBranchFilter("all");
                  setSearchQuery("");
                }}
              >
                Clear Filters
              </Button>
            </div>
          )}
        </div>


        {isLoading ? (
          <div className="space-y-8">
            {Array(3).fill(0).map((_, i) => (
              <div key={i} className="space-y-4">
                <Skeleton className="h-8 w-48" />
                <div className="grid md:grid-cols-4 lg:grid-cols-6 gap-4">
                  {Array(6).fill(0).map((_, j) => (
                    <Skeleton key={j} className="h-32" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : viewMode === "table" ? (
          <motion.div
            key="table"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <FamilyDataTable
              members={members}
              onMemberClick={(member) => setSelectedMember(member)}
              getGenerationLevel={getGenerationLevel}
              getParentNames={getParentNames}
              getSpouseNames={getSpouseNames}
              getChildrenCount={getChildrenCount}
            />
          </motion.div>
        ) : viewMode === "horizontal" ? (
          <motion.div
            key="horizontal"
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 50 }}
            transition={{ duration: 0.5 }}
          >
            <HorizontalTreeView
              members={displayMembers}
              patriarch={patriarch}
              matriarch={matriarch}
            />
          </motion.div>
        ) : viewMode === "radial" ? (
          <motion.div
            key="radial"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.5 }}
          >
            <RadialTreeView
              members={members}
              patriarch={patriarch}
              onMemberClick={(member) => setSelectedMember(member)}
            />
          </motion.div>
        ) : (
          <div className="space-y-12">
            {(patriarch || matriarch) && (
              <Card className="overflow-hidden border-2 border-amber-300 shadow-2xl">
                <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 text-white px-6 py-6">
                  <h2 className="text-3xl font-bold flex items-center gap-3">
                    <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
                      <Home className="w-7 h-7" />
                    </div>
                    The Founders
                  </h2>
                  <p className="text-amber-100 text-lg mt-2">The Foundation of Our Legacy</p>
                </div>
               
                <CardContent className="p-8 bg-gradient-to-br from-amber-50 to-orange-50">
                  <div className="grid md:grid-cols-2 gap-8 max-w-2xl mx-auto">
                    {patriarch && (
                      <div className="text-center">
                        <div className="relative inline-block">
                          {patriarch.profile_photo ? (
                            <img
                              src={patriarch.profile_photo}
                              alt={patriarch.full_name}
                              className="w-40 h-40 object-cover rounded-full ring-4 ring-amber-400 shadow-xl"
                            />
                          ) : (
                            <div className="w-40 h-40 bg-gradient-to-br from-amber-400 to-orange-500 rounded-full flex items-center justify-center ring-4 ring-amber-400 shadow-xl">
                              <User className="w-20 h-20 text-white" />
                            </div>
                          )}
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900 mt-4">{patriarch.full_name}</h3>
                        <p className="text-amber-700 font-medium mt-2">{patriarch.occupation}</p>
                      </div>
                    )}
                    {matriarch && (
                      <div className="text-center">
                        <div className="relative inline-block">
                          {matriarch.profile_photo ? (
                            <img
                              src={matriarch.profile_photo}
                              alt={matriarch.full_name}
                              className="w-40 h-40 object-cover rounded-full ring-4 ring-amber-400 shadow-xl"
                            />
                          ) : (
                            <div className="w-40 h-40 bg-gradient-to-br from-amber-400 to-orange-500 rounded-full flex items-center justify-center ring-4 ring-amber-400 shadow-xl">
                              <User className="w-20 h-20 text-white" />
                            </div>
                          )}
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900 mt-4">{matriarch.full_name}</h3>
                        <p className="text-amber-700 font-medium mt-2">{matriarch.occupation}</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}


            {directChildren.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
              >
                <Card className="overflow-hidden border-2 border-amber-200 shadow-xl">
                  <div
                    className="bg-gradient-to-r from-blue-500 to-blue-600 text-white px-6 py-4 cursor-pointer hover:from-blue-600 hover:to-blue-700 transition-all"
                    onClick={() => toggleBranch('gen2')}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-2xl font-bold flex items-center gap-3">
                          The {directChildren.length} Children of {patriarch?.preferred_name || 'Zubair'}
                        </h2>
                        <p className="text-blue-100 text-sm mt-1">
                          {directChildren.map(c => c.preferred_name || c.full_name.split(' ')[0]).join(' • ')}
                        </p>
                      </div>
                      <Button variant="ghost" size="icon" className="text-white hover:bg-white/20">
                        {isBranchCollapsed('gen2') ? (
                          <ChevronDown className="w-6 h-6" />
                        ) : (
                          <ChevronUp className="w-6 h-6" />
                        )}
                      </Button>
                    </div>
                  </div>
                 
                  <AnimatePresence>
                    {!isBranchCollapsed('gen2') && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3 }}
                      >
                        <CardContent className="p-6">
                          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                            {directChildren.map(child => (
                              <MemberCardWithTooltip key={child.id} member={child} />
                            ))}
                          </div>
                        </CardContent>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Card>
              </motion.div>
            )}


            {Object.keys(generation2ByParent).length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="space-y-8"
              >
                <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                  <ChevronRight className="w-6 h-6 text-amber-600" />
                  The Grandchildren
                </h2>
                {Object.values(generation2ByParent).map(({ parent, children }, idx) => (
                  <Card key={parent.id} className="overflow-hidden shadow-lg">
                    <div
                      className="bg-gradient-to-r from-purple-500 to-purple-600 text-white px-6 py-3 cursor-pointer hover:from-purple-600 hover:to-purple-700 transition-all"
                      onClick={() => toggleBranch(`gen3-${parent.id}`)}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-xl font-bold">
                            Children of {parent.preferred_name || parent.full_name.split(' ')[0]} ({children.length})
                          </h3>
                          <p className="text-purple-100 text-sm mt-1">
                            {children.map(c => c.preferred_name || c.full_name.split(' ')[0]).join(' • ')}
                          </p>
                        </div>
                        <Button variant="ghost" size="icon" className="text-white hover:bg-white/20">
                          {isBranchCollapsed(`gen3-${parent.id}`) ? (
                            <ChevronDown className="w-5 h-5" />
                          ) : (
                            <ChevronUp className="w-5 h-5" />
                          )}
                        </Button>
                      </div>
                    </div>
                    <AnimatePresence>
                      {!isBranchCollapsed(`gen3-${parent.id}`) && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3 }}
                        >
                          <CardContent className="p-6">
                            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                              {children.map(child => (
                                <MemberCardWithTooltip key={child.id} member={child} />
                              ))}
                            </div>
                          </CardContent>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Card>
                ))}
              </motion.div>
            )}


            {Object.keys(generation3ByParent).length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="space-y-8"
              >
                <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                  <ChevronRight className="w-6 h-6 text-amber-600" />
                  The Great-Grandchildren
                </h2>
                {Object.values(generation3ByParent).map(({ parent, children }) => (
                  <Card key={parent.id} className="overflow-hidden shadow-lg">
                    <div
                      className="bg-gradient-to-r from-green-500 to-green-600 text-white px-6 py-3 cursor-pointer hover:from-green-600 hover:to-green-700 transition-all"
                      onClick={() => toggleBranch(`gen4-${parent.id}`)}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-xl font-bold">
                            Children of {parent.preferred_name || parent.full_name.split(' ')[0]} ({children.length})
                          </h3>
                          <p className="text-green-100 text-sm mt-1">
                            {children.map(c => c.preferred_name || c.full_name.split(' ')[0]).join(' • ')}
                          </p>
                        </div>
                        <Button variant="ghost" size="icon" className="text-white hover:bg-white/20">
                          {isBranchCollapsed(`gen4-${parent.id}`) ? (
                            <ChevronDown className="w-5 h-5" />
                          ) : (
                            <ChevronUp className="w-5 h-5" />
                          )}
                        </Button>
                      </div>
                    </div>
                    <AnimatePresence>
                      {!isBranchCollapsed(`gen4-${parent.id}`) && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3 }}
                        >
                          <CardContent className="p-6">
                            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                              {children.map(child => (
                                <MemberCardWithTooltip key={child.id} member={child} />
                              ))}
                            </div>
                          </CardContent>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Card>
                ))}
              </motion.div>
            )}


            {Object.keys(generation4ByParent).length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.3 }}
                className="space-y-8"
              >
                <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                  <ChevronRight className="w-6 h-6 text-amber-600" />
                  The Great-Great-Grandchildren
                </h2>
                {Object.values(generation4ByParent).map(({ parent, children }) => (
                  <Card key={parent.id} className="overflow-hidden shadow-lg">
                    <div
                      className="bg-gradient-to-r from-pink-500 to-pink-600 text-white px-6 py-3 cursor-pointer hover:from-pink-600 hover:to-pink-700 transition-all"
                      onClick={() => toggleBranch(`gen5-${parent.id}`)}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-xl font-bold">
                            Children of {parent.preferred_name || parent.full_name.split(' ')[0]} ({children.length})
                          </h3>
                        </div>
                        <Button variant="ghost" size="icon" className="text-white hover:bg-white/20">
                          {isBranchCollapsed(`gen5-${parent.id}`) ? (
                            <ChevronDown className="w-5 h-5" />
                          ) : (
                            <ChevronUp className="w-5 h-5" />
                          )}
                        </Button>
                      </div>
                    </div>
                    <AnimatePresence>
                      {!isBranchCollapsed(`gen5-${parent.id}`) && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3 }}
                        >
                          <CardContent className="p-6">
                            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                              {children.map(child => (
                                <MemberCardWithTooltip key={child.id} member={child} />
                              ))}
                            </div>
                          </CardContent>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Card>
                ))}
              </motion.div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}